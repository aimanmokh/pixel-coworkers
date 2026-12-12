# Bullpen

A living pixel office for your Claude Code sessions. Agents walk to the filing cabinet to read, type real diffs at their desks, run commands at the terminal, raise their hand when they need you, and hire subagents who report back.

## Use

Run **Bullpen: Open Office** from the command palette. The office opens beside your editor and follows every Claude Code session on this machine.

**Bullpen: Open Office in Browser** opens the same view in your browser.

## Settings

- `bullpen.port`: the local port (default `4317`, bound to `127.0.0.1` only).
- `bullpen.sessions`: `all` (default) shows every Claude Code session on this computer; `workspace` shows only sessions started in the folders open in this window or below them. Reload the window after changing it.

## Privacy

Bullpen only reads `~/.claude/projects` and never sends anything off your machine. Secrets are redacted before they are drawn, and **Stream-safe** mode hides prompts, replies and code.

Not affiliated with Anthropic. MIT licensed.
