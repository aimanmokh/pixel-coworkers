# Bullpen

A living pixel office for your Claude Code sessions. Agents walk to the filing cabinet to read, type real diffs at their desks, run commands at the terminal, raise their hand when they need you, and hire subagents who report back.

## Use

Run **Bullpen: Open Office** from the command palette. The office opens beside your editor and follows every Claude Code session on this machine.

**Bullpen: Open Office in Browser** opens the same view in your browser.

## Start and resume agents

- **+ Agent** in the office header (or **Bullpen: New Claude Code Agent…**) asks which folder, then starts Claude Code there in a new terminal.
- **Bullpen: Resume a Recent Claude Code Session…** lists the last two weeks' sessions and resumes the one you pick in a new terminal.
- Click someone in the office, then **Terminal**, to bring their session's terminal forward. Sessions started elsewhere have no terminal Bullpen can find, so it offers to resume them in a new one (after asking).

Nothing starts without your pick or confirmation, and the browser tab cannot start anything. Each agent's terminal runs Claude Code directly (no shell) and closes when it exits. Bullpen stays off in Restricted Mode (untrusted workspaces).

## Settings

- `bullpen.port`: the local port (default `4317`, bound to `127.0.0.1` only).
- `bullpen.claudeCommand`: the command that starts Claude Code (default `claude`): a name found on PATH or a full path, plus plain arguments. It is never looked up in the project folder, and it is a machine setting, so a workspace cannot change it.
- `bullpen.sessions`: `all` (default) shows every Claude Code session on this computer; `workspace` shows only sessions started in the folders open in this window or below them. Reload the window after changing it.

## Privacy

Bullpen only reads `~/.claude/projects` and never sends anything off your machine. Secrets are redacted before they are drawn, and **Stream-safe** mode hides prompts, replies and code.

Not affiliated with Anthropic. MIT licensed.
