# Pull request policy

## Title

Every pull request title must use this exact structure:

```text
[Card number] <Conventional Commit type>(optional-scope): <short title>
```

Examples:

- `[FI-123] fix: import statement for credit card`
- `[FI-456] feat(goals): add contribution history`
- `[NO-JIRA] ci: enforce pull request metadata`

Use an `FI-<number>` card whenever one exists. Use `NO-JIRA` only when the work was explicitly approved without a Jira card. Allowed types are `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, and `revert`.

## Description

Complete every section of the repository pull request template. Do not remove required sections. Use `None` only where the template explicitly permits it.

### Request traceability

A pull request raised by FP Agent (`finsplore-agent[bot]`) must end with exactly one request traceability section:

```markdown
## Request traceability

| Field            | Value                                                                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Requested by     | <original requester's Discord display name>                                                                                                    |
| Source           | FP Agent Discord intake                                                                                                                        |
| Channel / thread | [<exact thread name>](https://discord.com/channels/<guild ID>/<thread ID>/<origin message ID>) (channel `<channel ID>` / thread `<thread ID>`) |
| Agent session ID | <orchestrator session ID>                                                                                                                      |
| Raised as        | finsplore-agent[bot]                                                                                                                           |
```

Use the person who sent the original actionable request, not a later commenter, Jira reporter, repository owner, machine owner, or implementation worker. Copy trusted intake metadata exactly; never invent missing provenance. The existing request-traceability check is authoritative for the accepted format.