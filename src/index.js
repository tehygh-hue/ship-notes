/**
 * Ship Notes — Forge 함수 핸들러.
 *
 * manifest.yml의 action 3개가 이 함수들과 연결된다.
 * 모든 Jira 호출은 api.asApp()으로 나가고, 쓰기(postReleaseNote)는 에이전트 프롬프트의
 * 확인 규칙과 함께 동작한다.
 */
import api, { route } from "@forge/api";
import { buildJql, summarizeIssue, audit, toAdf } from "./core.js";

const FIELDS = [
  "summary",
  "issuetype",
  "status",
  "labels",
  "components",
  "fixVersions",
  "description",
  "resolutiondate",
  "parent",
];

function resolveArgs(payload = {}) {
  const ctxKey = payload?.context?.jira?.projectKey;
  return {
    projectKey: payload.projectKey || payload.project || ctxKey,
    fixVersion: payload.fixVersion || payload.version || undefined,
  };
}

async function searchIssues({ projectKey, fixVersion }) {
  const jql = buildJql({ projectKey, fixVersion });
  const path = `/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=${FIELDS.join(",")}&maxResults=100`;
  const response = await api.asApp().requestJira(route`${path}`);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Jira search failed (${response.status}): ${body.slice(0, 300)}`);
  }
  const data = await response.json();
  return { jql, issues: data.issues ?? [] };
}

export async function collectContext(payload) {
  const { projectKey, fixVersion } = resolveArgs(payload);
  if (!projectKey) {
    return { error: "projectKey is required", hint: "Ask the user for the Jira project key (e.g. SHIP)." };
  }
  try {
    const { jql, issues } = await searchIssues({ projectKey, fixVersion });
    const summarized = issues.map(summarizeIssue);
    return {
      jql,
      projectKey,
      fixVersion: fixVersion ?? null,
      count: summarized.length,
      issues: summarized,
      note: summarized.length === 0
        ? "No completed issues matched. Check the version name, or widen the window."
        : "Use only these issues when writing notes.",
    };
  } catch (error) {
    return { error: String(error.message ?? error) };
  }
}

export async function auditContext(payload) {
  const { projectKey, fixVersion } = resolveArgs(payload);
  if (!projectKey) {
    return { error: "projectKey is required", hint: "Ask the user for the Jira project key (e.g. SHIP)." };
  }
  try {
    const { jql, issues } = await searchIssues({ projectKey, fixVersion });
    const report = audit(issues);
    return { jql, projectKey, fixVersion: fixVersion ?? null, ...report };
  } catch (error) {
    return { error: String(error.message ?? error) };
  }
}

export async function postReleaseNote(payload) {
  const issueKey = payload?.issueKey;
  const notes = payload?.notes;
  if (!issueKey || !/^[A-Z][A-Z0-9_]+-\d+$/.test(issueKey)) {
    return { error: "issueKey must look like SHIP-123" };
  }
  if (!notes || String(notes).trim().length < 20) {
    return { error: "notes are too short to post" };
  }
  if (String(notes).length > 20000) {
    return { error: "notes exceed 20000 characters" };
  }
  try {
    const response = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: toAdf(notes) }),
    });
    if (!response.ok) {
      const body = await response.text();
      return { error: `Comment failed (${response.status}): ${body.slice(0, 300)}` };
    }
    const data = await response.json();
    return { posted: true, issueKey, commentId: data.id ?? null, url: `https://your-site.atlassian.net/browse/${issueKey}` };
  } catch (error) {
    return { error: String(error.message ?? error) };
  }
}
