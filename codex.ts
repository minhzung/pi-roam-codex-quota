import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { parseQuota, record, type Reading } from "./quota.ts";

const MAX_BYTES = 256 * 1024;
const PASSTHROUGH = [
  "PATH", "HOME", "USERPROFILE", "SystemRoot", "CODEX_HOME", "TMPDIR", "TEMP", "TMP", "LANG",
  "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_RUNTIME_DIR", "DBUS_SESSION_BUS_ADDRESS",
  "HTTPS_PROXY", "HTTP_PROXY", "ALL_PROXY", "NO_PROXY", "https_proxy", "http_proxy", "all_proxy", "no_proxy",
  "SSL_CERT_FILE", "SSL_CERT_DIR", "NODE_EXTRA_CA_CERTS", "CODEX_CA_CERTIFICATE",
];

// No shell, no prompts or turns, and no raw CLI output in logs or in browser state.
export function readCodex(signal?: AbortSignal, executable = "codex"): Promise<Reading | null> {
  if (signal?.aborted) return Promise.resolve(null);
  const env = Object.fromEntries(PASSTHROUGH.flatMap((key) => {
    const value = process.env[key];
    return value === undefined ? [] : [[key, value]];
  }));
  return new Promise((resolve) => {
    const p = spawn(executable, ["app-server", "--listen", "stdio://"], {
      cwd: homedir(), env, stdio: ["pipe", "pipe", "ignore"], windowsHide: true,
    });
    let done = false;
    let initialized = false;
    let buffer = "";
    let bytes = 0;
    const finish = (reading: Reading | null = null) => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      signal?.removeEventListener("abort", stop);
      p.stdin.destroy();
      p.stdout.destroy();
      if (p.exitCode === null && p.signalCode === null && p.kill()) {
        const kill = setTimeout(() => { if (p.exitCode === null && p.signalCode === null) p.kill("SIGKILL"); }, 1000);
        kill.unref();
        p.once("exit", () => clearTimeout(kill));
      }
      resolve(reading);
    };
    const stop = () => finish();
    const timeout = setTimeout(stop, 10_000);
    const send = (message: object) => p.stdin.write(`${JSON.stringify(message)}\n`);
    p.on("error", stop);
    p.on("close", stop);
    p.stdin.on("error", stop);
    p.stdout.on("error", stop);
    p.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      if (done) return;
      bytes += Buffer.byteLength(chunk);
      if (bytes > MAX_BYTES) return finish();
      buffer += chunk;
      for (let end = buffer.indexOf("\n"); end !== -1 && !done; end = buffer.indexOf("\n")) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        try {
          const msg = record(JSON.parse(line));
          if (!initialized && msg?.id === 0) {
            if (!record(msg.result) || msg.error) return finish();
            initialized = true;
            send({ method: "initialized", params: {} });
            send({ id: 1, method: "account/rateLimits/read" });
          } else if (initialized && msg?.id === 1) {
            return finish(msg.error ? null : parseQuota(msg.result));
          }
        } catch {
          return finish();
        }
      }
    });
    signal?.addEventListener("abort", stop, { once: true });
    if (signal?.aborted) return stop();
    send({ id: 0, method: "initialize", params: {
      clientInfo: { name: "pi_roam_codex_quota", title: "Pi Roam Codex Quota", version: "0.1.2" },
    } });
  });
}
