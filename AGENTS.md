# Finsplore plugin: instructions for AI coding agents

This file is read by Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot and any other tool that supports `AGENTS.md`. `CLAUDE.md`, `GEMINI.md` and `.github/copilot-instructions.md` point here. Edit this file, not those.

## What this repo is

The public home of the Finsplore **plugin**: a bundle of skills (plain-text instructions) and a manifest that tells an AI app where the Finsplore MCP server is. One repo serves several AI platforms: Claude, Cursor, ChatGPT and Codex, and Perplexity today, with more planned.

It is **not** the Finsplore server. The MCP server (`/mcp`), OAuth and all tools live in a separate private repo and are not copied here.

Finsplore is for Australian users, uses their personal-finance ledger, and gives general information only. It does not give personal financial advice and does not move money.

## Current state

The six skills, the manifests for Claude, Cursor and ChatGPT/Codex, and the check script exist. The MCP server address in `mcp.json` and `.mcp.json` is `https://api.finsplore.io/mcp`. The logo is `assets/logo.png`. The plugin is not yet listed in any AI app's directory. Manifests for other platforms (for example Gemini CLI and Antigravity) do not exist yet. Do not describe planned files as if they exist.

## Layout

```
skills/<name>/SKILL.md      one folder per skill, the source of truth
plugin.json                 open Agent Plugins standard manifest
mcp.json, .mcp.json         the MCP server URL (keep both, with the same URL)
.claude-plugin/             Claude manifest
.cursor-plugin/             Cursor manifest
.codex-plugin/              ChatGPT and Codex manifest
scripts/check.mjs           the main CI check (run: node scripts/check.mjs)
.github/scripts/            tests for the pull-request description check
assets/logo.png             logo, referenced by the manifests
```

Keep `name` and `version` identical in every manifest. Change the server URL in both `mcp.json` and `.mcp.json` together.

## Rules

1. **This repo is public.** Never commit secrets, tokens, `.env` files, private hostnames, customer or user data, Jira or QA notes, or anything copied from the private server repo that is not meant to be public.
2. **No server code.** Do not add API, OAuth or tool-handler code.
3. **One skills folder for every platform.** Do not fork skill text per platform. Put platform differences in the manifests.
4. **Skills are plain instructions.** No claims that cannot be backed by a tool the server really provides. Money figures are computed by Finsplore and quoted as returned.
5. **Keep the wording honest.** General information only, Australia only, no advice, no money movement. Do not add marketing claims.
6. **Do not invent URLs, versions or sizes.** If a value is unknown, leave a clear `TODO` and tell the maintainer.
7. **Licence:** Apache-2.0. The licence does not grant the right to use the Finsplore name or logo (see the README).
8. **Manifests must stay valid.** Run `node scripts/check.mjs` before you finish. It needs no install.

## Commits and pull requests

- Use Conventional Commits: `feat(skills): ...`, `fix(manifest): ...`, `docs: ...`, `chore: ...`.
- Default branch is `main`. Follow the pull-request template.
- Keep a change to one concern. Mention any platform whose manifest changed.

### FP Agent pull requests

Pull requests opened by `finsplore-agent[bot]` must say who asked for the change and where. Add this section at the end of the description, after the template. CI fails without it. Pull requests from people do not need it.

```markdown
## Request traceability

| Field | Value |
|---|---|
| Requested by | <requester display name> |
| Source | FP Agent Discord intake |
| Channel / thread | [<exact thread name>](https://discord.com/channels/<server ID>/<thread ID>/<message ID>) (channel `<channel ID>` / thread `<thread ID>`) |
| Agent session ID | <session ID> |
| Raised as | finsplore-agent[bot] |
```

- Keep the heading, field names, `Source` and `Raised as` exactly as shown.
- `Requested by` is the person who sent the original Discord request. Use their display name. Use their Discord user ID only if the display name is unavailable. Never use a later commenter, the repository or machine owner, the Jira reporter, the worker, or whoever announces the pull request.
- `Channel / thread` links to the original request message in its Discord thread, with the channel and thread IDs in parentheses after the link. The link text is the exact thread name in Discord: do not shorten or reword it, and do not use an ID or a label such as `Discord thread`. Build the link only from the server, thread and message IDs in the request. Both thread IDs must match. The message ID is often the same as the thread ID, but check it.
- If the thread name contains a backtick, `[`, `]`, `<` or `\`, write a `\` before it.
- Never guess a missing value: ask the orchestrator for it. Empty values and placeholders (`TBD`, `n/a`, `<...>`) fail.
- If a value cannot be found, keep the ones you have and write `unavailable` for the missing one only. The check fails until someone supplies it. The one exception is the requester's display name: use their Discord user ID instead.
- Write a `|` inside a value as `\|`.
- CI cannot tell whether the requester is the right person or the thread name is exact, so check both yourself.
- To fix a failure, edit the description. The check runs again by itself. Re-running the old job does not help, because it reads the old description.
- If you change the check, run `node --test .github/scripts/request-traceability.test.js`.

## Where to look

- [README.md](README.md): what the plugin is, its skills and how to check it.
- [CONTRIBUTING.md](CONTRIBUTING.md): how people contribute.
- [SECURITY.md](SECURITY.md): how to report a vulnerability.
