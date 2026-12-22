"use strict";
// node --test .github/scripts/request-traceability.test.js
//
// Runs the script embedded in the workflow, so the cases cover what CI executes.
const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const workflow = readFileSync(join(__dirname, "../workflows/request-traceability.yml"), "utf8");
const script = workflow.split(/^ +script: \|\n/m)[1];
assert.ok(script, "the workflow has no embedded script");
const run = new Function("context", "core", script);

/** The failure message, or null when the description passes. */
function check(body) {
  let failure = null;
  let passed = false;
  const core = {
    info: () => (passed = true),
    setFailed: (message) => (failure = message),
  };
  run({ payload: { pull_request: { body } } }, core);
  assert.notStrictEqual(passed, failure !== null, "must either pass or fail");
  return failure;
}

const accepts = (body) => assert.strictEqual(check(body), null);
const rejects = (body, message) => {
  const failure = check(body);
  assert.ok(failure?.includes(message), `expected "${message}", got: ${failure}`);
};

const GUILD = "100000000000000001";
const CHANNEL = "200000000000000002";
const THREAD = "300000000000000003";
const MESSAGE = "400000000000000004";
const link = (label, path) => `[${label}](https://discord.com/channels/${path})`;
const ids = (channel, thread) => ` (channel \`${channel}\` / thread \`${thread}\`)`;
const IDS = ids(CHANNEL, THREAD);
const NAME = "Sample thread name";
const LINK = link(NAME, `${GUILD}/${THREAD}/${MESSAGE}`);
const THREAD_LINK = LINK + IDS;
const named = (name) => link(name, `${GUILD}/${THREAD}/${MESSAGE}`) + IDS;

const FIELDS = {
  "Requested by": "Sample Requester",
  Source: "FP Agent Discord intake",
  "Channel / thread": THREAD_LINK,
  "Agent session ID": "20260101_000000_abcdef12",
  "Raised as": "finsplore-agent[bot]",
};

/** A complete section. Override a field with another value, or null to drop it. */
function block(overrides = {}) {
  const rows = Object.entries({ ...FIELDS, ...overrides })
    .filter(([, value]) => value !== null)
    .map(([name, value]) => `| ${name} | ${value} |`);
  return ["## Request traceability", "", "| Field | Value |", "|---|---|", ...rows, ""].join("\n");
}

const template = readFileSync(join(__dirname, "../pull_request_template.md"), "utf8") + "\n";

test("accepts a complete section after this repository's template", () => {
  accepts(template + block());
});

test("accepts the exact format FP Agent is asked to write", () => {
  accepts(`${template}## Request traceability

| Field | Value |
|---|---|
| Requested by | Sample Requester |
| Source | FP Agent Discord intake |
| Channel / thread | [Sample thread name](https://discord.com/channels/100000000000000001/300000000000000003/300000000000000003) (channel \`200000000000000002\` / thread \`300000000000000003\`) |
| Agent session ID | 20260101_000000_abcdef12 |
| Raised as | finsplore-agent[bot] |
`);
});

test("accepts CRLF line endings", () => {
  accepts((template + block()).replaceAll("\n", "\r\n"));
});

test("accepts a section followed by another section", () => {
  accepts(`${block()}\n## Notes\n\n| Source | other |\n`);
});

test("accepts a padded table, as Prettier writes it", () => {
  accepts(block().replaceAll(" | ", "      |   "));
});

test("ignores copies inside code fences and HTML comments", () => {
  const body = `\`\`\`markdown\n${block()}\`\`\`\n\n<!--\n${block()}-->\n\n${block()}`;
  accepts(body);
  accepts(body.replaceAll("\n", "\r\n"));
});

test("finds the section after text that only looks like a fence or comment", () => {
  accepts(`<!--\n\`\`\`\n-->\n${block()}\n\`\`\`\ncode\n\`\`\`\n`);
  accepts(`\`\`\`code\`\`\`\n\n${block()}`);
  accepts(`Strips \`<!--\` markers.\n\n${block()}`);
});

for (const [name, value] of [
  // A thread started from a message has the ID of that message. A reply has its own ID.
  ["Channel / thread", link(NAME, `${GUILD}/${THREAD}/${THREAD}`) + IDS],
  ["Channel / thread", link(NAME, `${GUILD}/${THREAD}/${MESSAGE}`) + IDS],
  ["Channel / thread", named("[AU] Fix sign-in (part 2)")],
  ["Channel / thread", named(String.raw`a \| b \[c \`d`)],
  ["Channel / thread", named("修复登录 🐛")],
  ["Channel / thread", named("Discord thread links are broken")],
  ["Channel / thread", named("Service unavailable on login")],
  ["Requested by", "SampleRequester"],
  ["Requested by", "dev [AU]"],
  ["Requested by", String.raw`a \| b`],
  // The Discord user ID, when there is no display name.
  ["Requested by", "123456789012345678"],
  ["Requested by", "<@123456789012345678>"],
  ["Requested by", "<@!123456789012345678>"],
]) {
  test(`accepts the real value ${name} = ${value}`, () => accepts(block({ [name]: value })));
}

for (const [name, body] of [
  ["null body", null],
  ["empty body", ""],
  ["template only", template],
  ["only in a backtick fence", `${template}\`\`\`markdown\n${block()}\`\`\`\n`],
  ["only in a tilde fence", `${template}~~~\n${block()}~~~\n`],
  ["only in a CRLF fence", `${template}\`\`\`\n${block()}\`\`\`\n`.replaceAll("\n", "\r\n")],
  ["only in an HTML comment", `${template}<!--\n${block()}-->\n`],
  ["after an unclosed fence", `${template}\`\`\`\n${block()}`],
  ["after an unclosed HTML comment", `${template}<!--\n${block()}`],
  ["indented as code", block().replace(/^/gm, "    ")],
  ["wrong heading level", block().replace("## ", "### ")],
]) {
  test(`rejects a missing section: ${name}`, () => rejects(body, "found 0"));
}

test("rejects a duplicate section", () => {
  rejects(`${block()}\n${block()}`, "found 2");
  rejects(`${block()}\n${block()}`.replaceAll("\n", "\r\n"), "found 2");
  rejects(`${block()}\n##  Request Traceability ##\n`, "found 2");
});

for (const name of Object.keys(FIELDS)) {
  test(`rejects a missing, repeated or empty field: ${name}`, () => {
    rejects(block({ [name]: null }), `"${name}" must appear exactly once, found 0`);
    rejects(
      `${block()}| ${name} | ${FIELDS[name]} |\n`,
      `"${name}" must appear exactly once, found 2`,
    );
    rejects(block({ [name]: "" }), `"${name}"`);
  });
}

test("does not take a field from another section", () => {
  rejects(
    `${block({ "Requested by": null })}\n## Notes\n\n| Requested by | Someone |\n`,
    '"Requested by" must appear exactly once, found 0',
  );
});

test("rejects a value cut short by an unescaped pipe", () => {
  rejects(block({ "Channel / thread": "#a | b" }), '"Channel / thread" must appear exactly once');
});

test("rejects placeholders in every free-text field", () => {
  const placeholders =
    "- — ... ? TBA TBD ~~TBD~~ (unknown) `TBD` todo N/A n/a. unavailable (unavailable) none null XXXX <name> <!--name--> {{name}} ${NAME}";
  for (const name of ["Requested by", "Channel / thread", "Agent session ID"]) {
    for (const value of [...placeholders.split(" "), "[REQUESTER NAME]", "channel <id> / thread 1"])
      rejects(
        block({ [name]: value }),
        name === "Channel / thread" ? `"${name}" must be a link` : `"${name}" is empty or a placeholder`,
      );
  }
});

for (const [name, value] of [
  ["plain IDs", `channel ${CHANNEL} / thread ${THREAD}`],
  ["the old format: no message ID, IDs after a dash", `${link(NAME, `${GUILD}/${THREAD}`)} — channel \`${CHANNEL}\`, thread \`${THREAD}\``],
  ["no message ID", link(NAME, `${GUILD}/${THREAD}`) + IDS],
  ["the IDs after a dash", `${LINK} — channel \`${CHANNEL}\`, thread \`${THREAD}\``],
  ["the IDs separated by a comma", LINK + IDS.replace(" /", ",")],
  ["the IDs without parentheses", LINK + IDS.replace(/[()]/g, "")],
  ["a bare URL", `https://discord.com/channels/${GUILD}/${THREAD}/${MESSAGE}${IDS}`],
  ["a channel mention", `<#${THREAD}>`],
  ["a link shown as code", `\`${LINK}\`${IDS}`],
  ["the name without a link", NAME + IDS],
  ["no IDs after the link", LINK],
  ["no channel ID after the link", `${LINK} (thread \`${THREAD}\`)`],
  ["no thread ID after the link", `${LINK} (channel \`${CHANNEL}\`)`],
  ["the channel marked unavailable", `${LINK} (channel unavailable / thread \`${THREAD}\`)`],
  ["the thread marked unavailable", `${LINK} (channel \`${CHANNEL}\` / thread unavailable)`],
  ["IDs that are not shown as code", `${LINK} (channel ${CHANNEL} / thread ${THREAD})`],
  ["IDs that are too short", link(NAME, "789/456/456") + ids("123", "456")],
  ["text after the IDs", `${THREAD_LINK} or so`],
  ["a space inside the link", THREAD_LINK.replace("](", "] (")],
  ["an unclosed link", THREAD_LINK.replace(") (", " (")],
  ["http", THREAD_LINK.replace("https:", "http:")],
  ["another host", THREAD_LINK.replace("discord.com", "discord.com.example.com")],
  ["a message ID that is not an ID", link(NAME, `${GUILD}/${THREAD}/latest`) + IDS],
  ["an extra ID in the link", link(NAME, `${GUILD}/${THREAD}/${MESSAGE}/${MESSAGE}`) + IDS],
  ["a query string", link(NAME, `${GUILD}/${THREAD}/${MESSAGE}?a=1`) + IDS],
  ["a trailing slash", link(NAME, `${GUILD}/${THREAD}/${MESSAGE}/`) + IDS],
  ["no server ID", link(NAME, `${THREAD}/${MESSAGE}`) + IDS],
  ["an empty server ID", link(NAME, `/${THREAD}/${MESSAGE}`) + IDS],
  ["a direct-message link", link(NAME, `@me/${THREAD}/${MESSAGE}`) + IDS],
  ["a link inside the name", named("[a](https://example.com)")],
  ["an unescaped backtick in the name", named("a ` b")],
]) {
  test(`rejects a channel / thread value with ${name}`, () => {
    rejects(block({ "Channel / thread": value }), '"Channel / thread" must be a link');
  });
}

for (const name of [
  "",
  " ",
  "-",
  "🐛",
  "[]",
  THREAD,
  `<#${THREAD}>`,
  `\\[${THREAD}\\]`,
  `thread ${THREAD}`,
  `channel ${CHANNEL} / thread ${THREAD}`,
  `https://discord.com/channels/${GUILD}/${THREAD}`,
  "Discord thread",
  "link",
  "TBD",
  "thread name unavailable",
  "exact thread name",
]) {
  test(`rejects link text that is not a readable thread name: "${name}"`, () => {
    rejects(block({ "Channel / thread": named(name) }), '"Channel / thread" must');
  });
}

for (const name of [
  "TODO: add a logout button",
  "Todo (web): tidy settings",
  "Pending: approve the deploy",
  "Unknown: why sync fails",
  "None, just testing",
  String.raw`Fix \<Button> crash`,
  "Show {{name}} in emails",
  "Fix ${HOME} in setup",
  "if a < b and c > d fails",
  String.raw`\[\[AU\]\] Fix sign-in`,
  String.raw`Path C:\\`,
]) {
  test(`accepts a real thread name: ${name}`, () => {
    accepts(block({ "Channel / thread": named(name) }));
  });
}

for (const name of [
  "<exact thread name>",
  "Fix <Button> crash",
  "{{thread_name}}",
  "${THREAD_NAME}",
  "`TBD`",
  "Pending",
  "&nbsp;",
  `thread_${THREAD}`,
]) {
  test(`rejects link text that is a placeholder or is not shown: ${name}`, () => {
    rejects(block({ "Channel / thread": named(name) }), '"Channel / thread" must');
  });
}

test("rejects a value that is too long, without slowing down", () => {
  const start = Date.now();
  for (const text of [" ", "!"]) {
    const long = `a${text.repeat(60_000)}a`;
    rejects(block({ "Requested by": long }), '"Requested by" is too long');
    rejects(block({ "Channel / thread": named(long) }), '"Channel / thread" is too long');
  }
  assert.ok(Date.now() - start < 4_000);
});

for (const [name, value] of [
  ["a different thread in the URL", link(NAME, `${GUILD}/300000000000000004/${MESSAGE}`) + IDS],
  ["a different thread after the link", LINK + ids(CHANNEL, "300000000000000004")],
  ["a link to the channel", link(NAME, `${GUILD}/${CHANNEL}/${MESSAGE}`) + IDS],
  ["the channel and thread swapped", LINK + ids(THREAD, CHANNEL)],
]) {
  test(`rejects mismatched thread IDs: ${name}`, () => {
    rejects(block({ "Channel / thread": value }), "different thread IDs");
  });
}

for (const [name, value] of [
  ["channel and thread", link(NAME, `${GUILD}/${CHANNEL}/${MESSAGE}`) + ids(CHANNEL, CHANNEL)],
  ["server and channel", LINK + ids(GUILD, THREAD)],
  ["server and thread", link(NAME, `${GUILD}/${GUILD}/${MESSAGE}`) + ids(CHANNEL, GUILD)],
  ["server and message", link(NAME, `${GUILD}/${THREAD}/${GUILD}`) + IDS],
  ["channel and message", link(NAME, `${GUILD}/${THREAD}/${CHANNEL}`) + IDS],
]) {
  test(`rejects one ID used for both ${name}`, () => {
    rejects(block({ "Channel / thread": value }), "same ID");
  });
}

for (const value of [
  "finsplore-agent[bot]",
  "`finsplore-agent[bot]`",
  "@finsplore-agent",
  "FP Agent",
  "**FP-Agent**",
  "FP Agent (bot)",
  "<@&123456789012345678>",
  `<#${THREAD}>`,
  "display name unavailable",
  "Unknown user",
]) {
  test(`rejects a requester that is not a person: ${value}`, () => {
    rejects(block({ "Requested by": value }), '"Requested by" must be the person');
  });
}

for (const value of [
  "not available",
  "not provided",
  "unavailable (no display name)",
  "unknown (no name)",
  "TBD (ask orchestrator)",
  "TBD: ask",
  "N.A.",
  "pending",
  "[name]",
  "requester display name",
]) {
  test(`rejects a placeholder with extra words: ${value}`, () => {
    rejects(block({ "Requested by": value }), '"Requested by" is empty or a placeholder');
  });
}

for (const value of ["Tbdavid", "Unknown Pleasures", "Nada", "Pending-Pete", "Names Smith"]) {
  test(`accepts a display name that only resembles a placeholder: ${value}`, () => {
    accepts(block({ "Requested by": value }));
  });
}

for (const value of ["session unavailable", "[session id]", "lost", "see thread 2", "12"]) {
  test(`rejects a session ID that is not an ID: ${value}`, () => {
    rejects(block({ "Agent session ID": value }), '"Agent session ID" must be the session ID');
  });
}

test("accepts a UUID session ID", () => {
  accepts(block({ "Agent session ID": "00000000-0000-4000-8000-000000000001" }));
});

test("finds the section after a code fence inside a list", () => {
  accepts(`- \`\`\`sh\n  npm test\n  \`\`\`\n\n${block()}`);
  accepts(`1. ~~~\n   npm test\n   ~~~\n\n${block()}`);
  rejects(`- \`\`\`\n${block().replace(/^/gm, "  ")}  \`\`\`\n`, "found 0");
});

test("rejects rows that GitHub does not show as a table", () => {
  rejects(block().replace("| Field | Value |\n|---|---|\n", ""), "must be a table");
  rejects(block().replace("|---|---|\n", ""), "must be a table");
  rejects(block().replace("| Source", "\n| Source"), '"Source" must appear exactly once, found 0');
});

test("rejects a wrong fixed value", () => {
  rejects(block({ Source: "Slack" }), '"Source" must be "FP Agent Discord intake"');
  rejects(block({ "Raised as": "some-human" }), '"Raised as" must be "finsplore-agent[bot]"');
});

test("reports every problem at once", () => {
  const body = block({ "Requested by": "TBD", Source: null });
  rejects(body, '"Requested by"');
  rejects(body, '"Source"');
});

test("stays fast on a description at the GitHub size limit", () => {
  const start = Date.now();
  for (const text of ["`", "<!--", "```\n", "|", "\n", "<", "- "]) {
    check(`${text.repeat(65_000 / text.length)}\n${block({ "Requested by": "<".repeat(5_000) })}`);
  }
  assert.ok(Date.now() - start < 4_000);
});

test("runs for FP Agent only, on every event that can change the description", () => {
  assert.ok(
    workflow.includes("if: github.event.pull_request.user.login == 'finsplore-agent[bot]'"),
  );
  assert.ok(workflow.includes("types: [opened, edited, reopened, synchronize]"));
});

test("checks out nothing and has read permission only", () => {
  assert.ok(!workflow.includes("actions/checkout"));
  assert.ok(!workflow.includes("pull_request_target"));
  assert.doesNotMatch(workflow, /:\s*write/);
  assert.match(workflow, /^permissions:\n {2}pull-requests: read$/m);
});
