# Codex Quota

A small Pi Roam plugin that shows how much Codex quota is left in the **left sidebar**. Hover, click, or press Enter on the badge to see when the 5-hour and weekly windows reset. Unavailable readings show `⚠️ N/A`.

The badge is visible only to Pi owners, and only when the current session's main conversation uses a built-in OpenAI or OpenAI Codex provider with a ChatGPT sign-in. It reports **Codex subscription quota**, not OpenAI API billing.

## Install

1. On the machine running Pi Roam, put the Codex CLI on `PATH` and sign in with `codex login`.
2. Clone this repository. From the checkout, run `pi-roam plugin install "$PWD" --yes`.
3. Open a session that uses OpenAI with a ChatGPT sign-in. The badge sits just above the controls at the bottom of the left sidebar.

The badge reports the account signed in to the **local Codex CLI**. Pi Roam can be signed in to a different account; the plugin does not verify that the two match. Manage or remove the plugin from **Settings → This Pi → Plugins → Yours → Codex Quota**.

## Architecture

```mermaid
flowchart LR
  subgraph UI["Pi Roam browser"]
    direction TB
    Rail["Left sidebar · web.tsx"]
    Filter{"Pi owner and session uses<br/>OpenAI with ChatGPT sign-in?"}
    Badge["Quota badge and reset popover<br/>web.tsx · rail.module.css"]
    Rail --> Filter
    Filter -->|Yes| Badge
    Filter -->|No| Hidden["No badge"]
  end

  subgraph Server["Pi Roam server"]
    direction TB
    Remote["Owner-only quota state<br/>contract.ts · server.ts"]
    Client["Local JSON-RPC client<br/>codex.ts"]
    Parser["Keep the 5-hour and weekly windows;<br/>calculate percent remaining · quota.ts"]
    Remote -->|Refresh while badge is mounted| Client
    Parser -->|Percent remaining and reset timestamps| Remote
  end

  Codex["Local codex app-server<br/>uses the CLI's existing sign-in"]
  Badge -->|Subscribe| Remote
  Remote -->|Sanitized quota windows| Badge
  Client -->|account/rateLimits/read| Codex
  Codex -->|Rate-limit response| Parser
```

The server polls every two minutes while the badge is mounted, with a check around the next reset. The browser formats the timestamps as countdowns. Codex handles authentication; the plugin does not read credential files, log raw CLI output, or send a model prompt.

## Develop

From the checkout, run `npm test` (Node 24+) and `pi-roam plugin check .`. For a locally installed checkout, run `pi-roam apply` to reload changes. The `test/` folder contains automated tests and is not a separate plugin.
