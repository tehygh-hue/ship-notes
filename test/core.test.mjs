import test from "node:test";
import assert from "node:assert/strict";
import { route } from "@forge/api";

import { buildJql, summarizeIssue, isVagueSummary, findContextGaps, audit, toAdf, draftSkeleton } from "../src/core.js";

const issue = (key, summary, extra = {}) => ({
  key,
  fields: {
    summary,
    issuetype: { name: "Story" },
    status: { name: "Done" },
    labels: [],
    components: [],
    fixVersions: [{ name: "2.4.0" }],
    description: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "When a user opens the board, the filter resets to All." }] }] },
    resolutiondate: "2026-12-01T10:00:00.000+0000",
    ...extra,
  },
});

test("buildJql pins the version when given", () => {
  const jql = buildJql({ projectKey: "SHIP", fixVersion: "2.4.0" });
  assert.equal(jql, 'project = "SHIP" AND statusCategory = Done AND fixVersion = "2.4.0" ORDER BY resolved DESC');
});

test("buildJql falls back to a day window", () => {
  const jql = buildJql({ projectKey: "SHIP", now: new Date("2026-12-17T00:00:00Z"), sinceDays: 14 });
  assert.match(jql, /statusChanged >= "2026-12-03"/);
  assert.doesNotMatch(jql, /fixVersion/);
});

test("buildJql rejects a suspicious project key", () => {
  assert.throws(() => buildJql({ projectKey: 'SHIP" OR project = "X' }), /projectKey/);
});

test("the Jira search route puts jql in the query slot, not the path", () => {
  const jql = buildJql({ projectKey: "SHIP", fixVersion: "2.4.0" });
  const r = route`/rest/api/3/search/jql?jql=${jql}&fields=${["summary", "issuetype"].join(",")}&maxResults=100`;
  assert.match(r.value, /^\/rest\/api\/3\/search\/jql\?jql=/);
  assert.match(r.value, /fixVersion%20%3D%20%222\.4\.0%22/);
  assert.match(r.value, /fields=summary%2Cissuetype&maxResults=100$/);
  // The old form interpolated the whole URL into a path slot, which `route` rejects.
  assert.throws(() => route`${"/rest/api/3/search/jql?jql=" + encodeURIComponent(jql)}`, /path manipulation/);
});

test("summarizeIssue keeps only release-note fields", () => {
  const s = summarizeIssue(issue("SHIP-1", "Board filter resets after refresh"));
  assert.equal(s.key, "SHIP-1");
  assert.deepEqual(s.fixVersions, ["2.4.0"]);
  assert.equal(s.hasDescription, true);
});

test("vague summaries are caught", () => {
  assert.equal(isVagueSummary("Fix bug"), true);
  assert.equal(isVagueSummary("Misc"), true);
  assert.equal(isVagueSummary("Board filter resets to All after refresh"), false);
});

test("context gaps cover version, description and vague summary", () => {
  const issues = [
    issue("SHIP-1", "Board filter resets to All after refresh"),
    issue("SHIP-2", "Update", { fixVersions: [], description: null }),
    issue("SHIP-3", "Board filter resets to All after page refresh"),
  ];
  const gaps = findContextGaps(issues);
  const kinds = gaps.map((g) => g.kind);
  assert.ok(kinds.includes("no-fix-version"));
  assert.ok(kinds.includes("no-description"));
  assert.ok(kinds.includes("vague-summary"));
  assert.ok(kinds.includes("possible-duplicate"));
  assert.equal(gaps.filter((g) => g.key === "SHIP-2").length, 3);
});

test("audit separates ready from gaps", () => {
  const issues = [issue("SHIP-1", "Board filter resets to All after refresh"), issue("SHIP-2", "Fix bug", { description: null })];
  const report = audit(issues);
  assert.equal(report.total, 2);
  assert.equal(report.ready, 1);
  assert.equal(report.withGaps, 1);
  assert.ok(report.topGaps.length >= 1);
});

test("toAdf merges consecutive bullets and keeps headings", () => {
  const adf = toAdf("# Fixed\n- one (SHIP-1)\n- two (SHIP-2)\n\nPlain sentence.");
  assert.equal(adf.type, "doc");
  assert.equal(adf.content[0].type, "heading");
  assert.equal(adf.content[1].type, "bulletList");
  assert.equal(adf.content[1].content.length, 2);
  assert.equal(adf.content[2].type, "paragraph");
});

test("toAdf renders the markdown the agent actually writes", () => {
  const adf = toAdf("### Release Notes\n**Improved**\n- Fixed **SHIP-5** wording (SHIP-5)\n---\nDone.");
  assert.equal(adf.content[0].attrs.level, 3);
  assert.deepEqual(adf.content[1], { type: "paragraph", content: [{ type: "text", text: "Improved", marks: [{ type: "strong" }] }] });
  const item = adf.content[2].content[0].content[0].content;
  assert.equal(item[0].text, "Fixed ");
  assert.deepEqual(item[1], { type: "text", text: "SHIP-5", marks: [{ type: "strong" }] });
  assert.equal(adf.content[3].type, "rule");
  assert.equal(adf.content[4].type, "paragraph");
});

test("draftSkeleton groups by type and keeps issue keys", () => {
  const text = draftSkeleton([
    { key: "SHIP-1", summary: "Board filter resets", type: "Bug", labels: [] },
    { key: "SHIP-2", summary: "Board loads faster", type: "Story", labels: ["improvement"] },
  ]);
  assert.match(text, /# Fixed\n- Board filter resets \(SHIP-1\)/);
  assert.match(text, /# Improved\n- Board loads faster \(SHIP-2\)/);
});
