# Ship Notes — 릴리스 노트를 '맥락'으로 쓰는 Jira 에이전트

Codegeist 2026 (Atlassian) 출품작. Forge `rovo:agent` + `action` 3개.

> **상태 (2026-12-18)**: Forge 앱 등록·배포(`production`, v2.2.0)·Jira 설치·Rovo 에이전트 동작까지 실제 확인 완료.
> 앱 ID `ari:cloud:ecosystem::app/60ad3e9c-fb48-48fc-8acd-9801ab9b7417` · 개발자 공간 `tehygh-labs`
> 설치 링크(심사위원용): [Distribution install link](INSTALL_LINK.md) 파일 참고 — Developer console → Distribution → Installation link (Jira).
> 단위 테스트 11/11 통과(`npm test`), `forge lint` 0건, `forge deploy` 성공.
> 데모 영상(공개, 2:01): https://youtu.be/gLhBUPeGd9U (채널 tehygh labs — 실제 데모 사이트 스크린샷 + 영어 내레이션으로 구성)
> **Devpost 최종 제출 완료 (2026-12-18)**: https://devpost.com/software/ship-notes — 카테고리 Apps for Software Teams, 보너스 Best Agents - Rovo/Assignable agents

![Ship Notes agent auditing context in Jira](docs/screenshots/05-agent-audit.png)

## 무엇을 하는가

릴리스 노트는 "무엇이 바뀌었나"를 쓰는 일이 아니라 **맥락을 모아 판단하는 일**이다.
완료된 이슈 중 버전이 안 붙은 것, 설명이 없는 것, 요약이 "Fix bug"인 것, 중복처럼 보이는 것이 섞여 있으면
노트는 자동으로 틀린다. Ship Notes는 그 두 가지를 같이 한다.

1. **맥락 수집** — 완료된 이슈와 릴리스 노트에 필요한 필드만 모은다(버전·라벨·컴포넌트·설명 유무).
2. **맥락 감사** — 노트가 틀리게 되는 이유를 규칙으로 찾는다: `no-fix-version`, `no-description`,
   `vague-summary`, `possible-duplicate`. 결과는 이슈 키와 함께 나온다.
3. **초안 작성** — 에이전트가 New / Improved / Fixed 로 묶어 쓰고, 모든 항목에 이슈 키를 붙인다.
4. **확인 후 게시** — 사용자가 명시적으로 승인한 경우에만 이슈에 댓글로 게시한다(에이전트 프롬프트의 가드레일 + Rovo 승인 화면).

## 구조

```
manifest.yml            rovo:agent 1개 + action 3개 + function 3개 (nodejs24.x)
src/core.js             JQL 생성 · 컨텍스트 갭 규칙 · ADF 변환 · 골격 작성 (순수 함수, 테스트 대상)
src/index.js            Forge 핸들러 3개 (collectContext / auditContext / postReleaseNote)
test/core.test.mjs      node:test 11건
docs/devpost-submission.md  Devpost 제출문(영문)
docs/video-script.md    데모 영상 스토리보드
docs/screenshots/       실제 Jira 사이트에서 찍은 스크린샷 5장
INSTALL_LINK.md         심사위원용 설치 링크
PRIVACY.md / TERMS.md   배포 콘솔에 등록한 개인정보처리방침·이용약관
```

| action | 성격 | 하는 일 |
| --- | --- | --- |
| `collect-release-context` | GET | `project = X AND statusCategory = Done AND fixVersion = "Y"`로 완료 이슈 수집, 필드 정리 |
| `audit-context` | GET | 같은 조건으로 모아 갭 4종 판정 → `ready / withGaps / topGaps` |
| `post-release-note` | CREATE | 확인된 노트를 ADF로 변환해 이슈 댓글로 게시(20,000자 제한) |

## 실제 검증 기록 (2026-12-18)

- `forge register` → `ari:cloud:ecosystem::app/60ad3e9c-...` (개발자 공간 `tehygh-labs`)
- `forge lint` → No issues found
- `forge deploy -e development` / `-e production` → v2.2.0 배포 성공
- 데모 사이트 `one-atlas-a8n2h.atlassian.net` (Forge demo site) Jira에 설치, 프로젝트 `SHIP`와 버전 `2.4.0`,
  완료 이슈 7개(SHIP-1~7; 그중 SHIP-4 "Fix bug", SHIP-5 중복 요약, SHIP-7 버전 없음) 준비
- Rovo 채팅에서 **Ship Notes** 에이전트 선택 → "Audit which shipped issues are missing context for project SHIP, version 2.4.0."
  → 응답: Total issues 6 · Ready 4 · With gaps 2 · Vague Summary 1(SHIP-4) · Possible Duplicate 1(SHIP-5, SHIP-1과 중복)
- "Draft release notes for project SHIP, version 2.4.0." → New/Improved/Fixed 초안 + "Before you publish" 목록 + 게시 확인 질문
- "Post the notes to SHIP-6." → Rovo 승인 카드 → Confirm selected → `Ship Notes` 작성자로 댓글 게시(ADF: heading/strong/bulletList/rule)
- **실제 실행에서 찾아 고친 버그 2건**
  1. `searchIssues`가 전체 URL을 `route` 태그의 path 슬롯에 넣어 Forge가 `Disallowing path manipulation attempt`로 거부 → query 슬롯 보간으로 수정 + 회귀 테스트 추가
  2. 에이전트가 쓴 Markdown(`**굵게**`, `###`, `---`)이 댓글에 문자 그대로 나오던 문제 → `toAdf`가 strong mark·rule·heading level 처리, 테스트 추가
  - `postReleaseNote`가 가짜 `your-site.atlassian.net` URL을 반환하던 것도 제거

스크린샷: `docs/screenshots/01-jira-issues.png` → `02-agent-draft.png` → `03-agent-confirm.png` → `04-posted-comment.png` → `05-agent-audit.png`

## 테스트

```bash
npm install
npm test        # node --test → 11 passing (Node 22+)
```

JQL 인젝션 방지(프로젝트 키 정규식), `route` 쿼리 슬롯 회귀, 모호한 요약 판정, 중복 요약 탐지,
ADF 변환(굵게·구분선·불릿 병합)까지 단위 테스트로 고정했다.

## 배포 절차 (재현용)

```bash
npm install -g @forge/cli
forge login                                  # Atlassian 계정(tehygh@gmail.com)
cd codegeist2026-ship-notes
npm install
forge register "Ship Notes" -s <developer-space-id> -y
forge deploy -e production
forge install --product Jira --site <your-site>.atlassian.net -e production
forge install --upgrade ...                  # 스코프 변경 시
```

공유: Developer console → Distribution → Edit → Sharing with anyone → 회사/지원 연락처/개인정보처리방침 URL 입력 → Jira 체크 → 설치 링크 생성.

### 확인이 필요한 부분(정직하게)

- Rovo가 켜진 사이트여야 에이전트가 보인다(데모 사이트에서는 기본 활성).
- `post-release-note`는 `write:jira-work` 권한이 필요하다. 설치 시 권한 승인 화면이 한 번 뜬다.
- 데모 영상은 실제 화면 스크린샷과 실측 결과로 구성했고(별도 파일 참고), 유튜브 공개 업로드 링크는 제출 문서에 적는다.

## Codegeist 2026 대응

| 요구 | 대응 |
| --- | --- |
| Forge 앱 + Atlassian 제품 연동 | Forge `rovo:agent` + Jira REST(api.asApp) |
| 카테고리 | Apps for Software Teams |
| 보너스 | Best Agents — Rovo/Assignable agents (`rovo:agent` 모듈) |
| 설치 링크·설치 안내 | `INSTALL_LINK.md` + README 배포 절차 + Devpost Testing instructions |
| 5분 데모 영상 | `docs/video-script.md` |
| 영문 자료 | `docs/devpost-submission.md` |
