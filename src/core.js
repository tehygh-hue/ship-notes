/**
 * Ship Notes — 순수 로직.
 *
 * Forge 런타임 밖에서도 돌아가게 만들어서 (1) 단위 테스트가 가능하고
 * (2) JQL·컨텍스트 갭 판정이 API 호출과 분리되어 검토 가능하다.
 */

const VAGUE_PATTERNS = [
  /^(fix|fixed|update|updated|change|changed|improve|improved|misc|various)\b/i,
  /\b(wip|todo|tbd)\b/i,
];

const MIN_SUMMARY_WORDS = 5;
const SIMILARITY_THRESHOLD = 0.8;

/** 완료된 이슈를 모으는 JQL. 고정 버전이 있으면 그 버전, 없으면 최근 N일. */
export function buildJql({ projectKey, fixVersion, sinceDays = 30, now = new Date() } = {}) {
  if (!projectKey || !/^[A-Z][A-Z0-9_]+$/.test(String(projectKey).trim())) {
    throw new Error("projectKey must look like SHIP (uppercase letters, digits, underscore)");
  }
  const parts = [`project = "${String(projectKey).trim()}"`, "statusCategory = Done"];
  if (fixVersion) {
    parts.push(`fixVersion = "${String(fixVersion).trim().replace(/"/g, '\\"')}"`);
  } else {
    const since = new Date(now.getTime() - sinceDays * 24 * 60 * 60 * 1000);
    parts.push(`statusChanged >= "${since.toISOString().slice(0, 10)}"`);
  }
  const where = parts.join(" AND ");
  return `${where} ORDER BY resolved DESC`;
}

/** Jira 응답에서 릴리스 노트에 필요한 필드만 남긴다. */
export function summarizeIssue(issue) {
  const f = issue?.fields ?? {};
  return {
    key: issue?.key ?? "",
    summary: (f.summary ?? "").trim(),
    type: f.issuetype?.name ?? "Task",
    status: f.status?.name ?? "",
    labels: [...(f.labels ?? [])].sort(),
    components: (f.components ?? []).map((c) => c.name),
    fixVersions: (f.fixVersions ?? []).map((v) => v.name),
    hasDescription: Boolean((f.description && JSON.stringify(f.description).length > 40)),
    resolved: f.resolutiondate ?? null,
    parentKey: f.parent?.key ?? null,
  };
}

function words(text) {
  return text.toLowerCase().replace(/[^a-z0-9가-힣\s]/g, " ").split(/\s+/).filter(Boolean);
}

/** 요약이 "무엇이 바뀌었는지"를 말하지 못하는지. */
export function isVagueSummary(summary) {
  const text = (summary ?? "").trim();
  if (!text) return true;
  if (words(text).length < MIN_SUMMARY_WORDS) return true;
  return VAGUE_PATTERNS.some((re) => re.test(text));
}

function similar(a, b) {
  const A = new Set(words(a));
  const B = new Set(words(b));
  if (!A.size || !B.size) return 0;
  let shared = 0;
  for (const w of A) if (B.has(w)) shared += 1;
  return shared / Math.max(A.size, B.size);
}

/** 릴리스 노트가 틀리게 되는 이유를 이슈별로 모은다. 규칙 기반·결정론. */
export function findContextGaps(issues = []) {
  const gaps = [];
  const seen = [];
  for (const raw of issues) {
    const issue = raw.key && raw.fields ? summarizeIssue(raw) : raw;
    const add = (kind, detail) => gaps.push({ key: issue.key, kind, detail });

    if (!issue.fixVersions.length) add("no-fix-version", "완료됐지만 버전이 없다. 이 이슈는 어느 릴리스에도 들어가지 않는다.");
    if (!issue.hasDescription) add("no-description", "설명이 없어 무엇이 바뀌었는지 확인할 수 없다.");
    if (isVagueSummary(issue.summary)) add("vague-summary", `요약이 모호하다: "${issue.summary}"`);

    for (const other of seen) {
      if (similar(other.summary, issue.summary) >= SIMILARITY_THRESHOLD) {
        add("possible-duplicate", `${other.key}와 요약이 거의 같다.`);
      }
    }
    seen.push(issue);
  }
  return gaps;
}

export function audit(issues = []) {
  const summarized = issues.map((i) => (i.key && i.fields ? summarizeIssue(i) : i));
  const gaps = findContextGaps(summarized);
  const byKey = new Map();
  for (const gap of gaps) {
    if (!byKey.has(gap.key)) byKey.set(gap.key, []);
    byKey.get(gap.key).push(gap.kind);
  }
  const counts = {};
  for (const gap of gaps) counts[gap.kind] = (counts[gap.kind] ?? 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return {
    total: summarized.length,
    ready: summarized.length - byKey.size,
    withGaps: byKey.size,
    gaps,
    topGaps: top.map(([kind, count]) => ({ kind, count })),
  };
}

/** 한 줄 안의 **굵게** 표시를 ADF text 노드(strong mark)로 바꾼다. */
function inlineNodes(text) {
  const nodes = [];
  for (const part of String(text).split(/(\*\*[^*]+\*\*)/g)) {
    if (!part) continue;
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
      nodes.push({ type: "text", text: part.slice(2, -2), marks: [{ type: "strong" }] });
    } else {
      nodes.push({ type: "text", text: part });
    }
  }
  return nodes;
}

/** 노트 텍스트를 Jira 댓글용 ADF로. 제목(#), 불릿(- / *), **굵게**, 구분선(---), 빈 줄을 지원한다. */
export function toAdf(text) {
  const content = [];
  for (const line of String(text ?? "").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      content.push({ type: "rule" });
    } else if (/^#{1,6}\s+/.test(trimmed)) {
      const level = Math.min(6, trimmed.match(/^#+/)[0].length);
      content.push({ type: "heading", attrs: { level }, content: inlineNodes(trimmed.replace(/^#+\s*/, "")) });
    } else if (/^[-*]\s+/.test(trimmed)) {
      content.push({
        type: "bulletList",
        content: [{
          type: "listItem",
          content: [{ type: "paragraph", content: inlineNodes(trimmed.replace(/^[-*]\s+/, "")) }],
        }],
      });
    } else {
      content.push({ type: "paragraph", content: inlineNodes(trimmed) });
    }
  }
  // 연속된 bulletList는 하나로 합친다(ADF 규칙).
  const merged = [];
  for (const node of content) {
    const last = merged[merged.length - 1];
    if (node.type === "bulletList" && last?.type === "bulletList") {
      last.content.push(...node.content);
    } else {
      merged.push(node);
    }
  }
  return { type: "doc", version: 1, content: merged };
}

/** 릴리스 노트 골격(모델이 없을 때도 동작하는 안전한 기본값). */
export function draftSkeleton(issues = []) {
  const sections = { New: [], Improved: [], Fixed: [] };
  for (const issue of issues) {
    const bucket = issue.type === "Bug" ? "Fixed" : issue.labels?.includes("improvement") ? "Improved" : "New";
    sections[bucket].push(`- ${issue.summary} (${issue.key})`);
  }
  return Object.entries(sections)
    .filter(([, items]) => items.length)
    .map(([title, items]) => `# ${title}\n${items.join("\n")}`)
    .join("\n\n");
}
