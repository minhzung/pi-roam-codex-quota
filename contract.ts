import { int, nul, obj, Server, union } from "@earendil-works/pi-roam/v1";
import { codexQuota } from "./plugin.ts";

const Window = obj({ left: int({ min: 0, max: 100 }), resetAt: union([int({ min: 1 }), nul()]) });
const Reading = union([obj({ short: union([Window, nul()]), weekly: union([Window, nul()]) }), nul()]);

export const CodexReading = codexQuota.remote("reading", {
  version: 1,
  params: {},
  hostAddress: () => Server(),
  admission: obj({}),
  state: { reading: Reading },
});
