# Codex Quota

A small Pi Roam plugin that shows how much Codex quota is left in the **left sidebar**. Hover, click, or press Enter on the badge to see when the 5-hour and weekly windows reset. Unavailable readings show `⚠️ N/A`.

The badge is visible only to Pi owners, and only when the current session's main conversation uses a built-in OpenAI or OpenAI Codex provider with a ChatGPT sign-in. It reports **Codex subscription quota**, not OpenAI API billing.

## Install

1. On the machine running Pi Roam, put the Codex CLI on `PATH` and sign in with `codex login`.
2. Clone this repository. From the checkout, run `pi-roam plugin install "$PWD" --yes`.
3. Open a session that uses OpenAI with a ChatGPT sign-in. The badge sits just above the controls at the bottom of the left sidebar.

The badge reports the account signed in to the **local Codex CLI**. Pi Roam can be signed in to a different account; the plugin does not verify that the two match. Manage or remove the plugin from **Settings → This Pi → Plugins → Yours → Codex Quota**.

## Architecture

The browser shows the badge, the Pi server schedules the checks, and the local Codex CLI talks to OpenAI. **Only percentages and reset times go back to the browser.**

```mermaid
flowchart TD
    accTitle: How Codex Quota updates the Pi Roam sidebar
    accDescr: The badge appears only for owners using a ChatGPT sign-in. The Pi server asks the local Codex CLI to read quota, then returns only percentages and reset times.

    Start(["Open a Pi Roam session"]) --> Check{"Pi owner using an OpenAI<br/>subscription provider?"}
    Check -->|No| Hidden(["Keep the badge hidden"])
    Check -->|Yes| Poll["Pi server asks the local Codex CLI<br/>for quota on open, then every 2 minutes"]
    Poll --> Read["Codex CLI reads quota from OpenAI<br/>using its existing sign-in"]
    Read --> Filter["Pi server keeps only the 5h and 7d<br/>percentages and reset times"]
    Filter --> Badge(["Sidebar shows quota remaining<br/>Hover or click for reset times"])
```

| Part | Files | Role |
| --- | --- | --- |
| Sidebar | [`web.tsx`](web.tsx), [`rail.module.css`](rail.module.css) | Shows the badge and formats reset countdowns. |
| Pi server | [`contract.ts`](contract.ts), [`server.ts`](server.ts) | Restricts quota reads to owners and schedules refreshes. |
| Codex adapter | [`codex.ts`](codex.ts), [`quota.ts`](quota.ts) | Calls the local App Server and filters its response. |

## Network and quota checks

A mounted badge normally triggers **one quota check every two minutes** (about **0.5 checks per minute**), plus an initial check and an earlier check around a quota reset. Hover and click use the last reading and do not trigger a new check. The polling loop stops when Pi Roam releases the badge’s subscription.

The plugin makes one local [`account/rateLimits/read`](https://developers.openai.com/codex/app-server/#6-rate-limits-chatgpt) call per check. This is a documented, read-only Codex App Server method, not a model request. Any network traffic is handled by the Codex CLI, so the polling interval is **not** an exact count of HTTP requests to OpenAI. OpenAI’s App Server docs do not list a per-minute limit for this method. The plugin does not read credential files, log raw CLI output, or send a model prompt.

## Develop

From the checkout, run `npm test` (Node 24+) and `pi-roam plugin check .`. For a locally installed checkout, run `pi-roam apply` to reload changes. The `test/` folder contains automated tests and is not a separate plugin.
