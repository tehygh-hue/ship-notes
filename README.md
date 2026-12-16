# Ship Notes — 릴리스 노트를 '맥락'으로 쓰는 Jira 에이전트

Codegeist 2026 (Atlassian) 출품작. Forge `rovo:agent` + `action` 3개.

> **상태**: 코드·테스트 완료(단위 테스트 9/9), **Atlassian 계정 로그인과 `forge deploy`는 사용자 단계**.
> 이 저장소는 그대로 배포할 수 있게 작성했지만, 이 작업 환경에는 Atlassian 계정이 없어 배포·설치 링크 발급을 하지 못했다.
> `manifest.yml`의 `app.id`는 `forge register`가 자동으로 채우는 자리표시자다.

## 무엇을 하는가

릴리스 노트는 "무엇이 바뀌었나"를 쓰는 일이 아니라 **맥락을 모아 판단하는 일**이다.
완료된 이슈 중 버전이 안 붙은 것, 설명이 없는 것, 요약이 "Fix bug"인 것, 중복처럼 보이는 것이 섞여 있으면
노트는 자동으로 틀린다. Ship Notes는 그 두 가지를 같이 한다.

1. **맥락 수집** — 완료된 이슈와 릴리스 노트에 필요한 필드만 모은다(버전·라벨·컴포넌트·설명 유무).
2. **맥락 감사** — 노트가 틀리게 되는 이유를 규칙으로 찾는다: `no-fix-version`, `no-description`,
   `vague-summary`, `possible-duplicate`. 결과는 이슈 키와 함께 나온다.
3. **초안 작성** — 에이전트가 New / Improved / Fixed 로 묶어 쓰고, 모든 항목에 이슈 키를 붙인다.
4. **확인 후 게시** — 사용자가 명시적으로 승인한 경우에만 이슈에 댓글로 게시한다(에이전트 프롬프트의 가드레일).

## 구조

```
manifest.yml            rovo:agent 1개 + action 3개 + function 3개 (nodejs24.x)
src/core.js             JQL 생성 · 컨텍스트 갭 규칙 · ADF 변환 · 골격 작성 (순수 함수, 테스트 대상)
src/index.js            Forge 핸들러 3개 (collectContext / auditContext / postReleaseNote)
test/core.test.mjs      node:test 9건
```

| action | 성격 | 하는 일 |
| --- | --- | --- |
| `collect-release-context` | GET | `project = X AND statusCategory = Done AND fixVersion = "Y"`로 완료 이슈 수집, 필드 정리 |
| `audit-context` | GET | 같은 조건으로 모아 갭 4종 판정 → `ready / withGaps / topGaps` |
| `post-release-note` | CREATE | 확인된 노트를 ADF로 변환해 이슈 댓글로 게시(20,000자 제한) |

## 테스트

```bash
npm test        # node --test → 9 passing
```

JQL 인젝션 방지(프로젝트 키 정규식), 모호한 요약 판정, 중복 요약 탐지, ADF 병합까지 단위 테스트로 고정했다.

## 배포 (사용자 단계)

공식 문서: https://developer.atlassian.com/platform/forge/getting-started/ ·
https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app

```bash
# 1. 준비 (Node 22 이상)
npm install -g @forge/cli
forge login                      # Atlassian 계정 로그인(브라우저)

# 2. 앱 등록 (manifest.yml의 app.id가 자동으로 채워진다)
cd codegeist2026-ship-notes
forge register

# 3. 의존성·배포
npm install
forge deploy -e development

# 4. 내 사이트에 설치 (Jira)
forge install --product jira --site <your-site>.atlassian.net -e development
```

심사위원용 설치 링크는 배포 후 **개발자 콘솔 → 해당 앱 → Distribution(배포) 탭의 공유 링크**로 만든다.
콘솔: https://developer.atlassian.com/console/myapps/

### 확인이 필요한 부분(정직하게)

- `rovo:agent` / `action` / `function` 스키마는 Atlassian 공식 문서(2026-11-23 갱신) 기준으로 작성했다.
  실제 `forge deploy`는 실행해 보지 못했다(계정 없음).
- Rovo가 켜진 사이트여야 에이전트가 보인다(관리자 설정에서 Rovo 활성화).
- `post-release-note`는 `write:jira-work` 권한이 필요하다. 심사용 사이트에서 권한 승인 화면이 한 번 뜬다.

## Codegeist 2026 대응

| 요구 | 대응 |
| --- | --- |
| Forge 앱 + Atlassian 제품 연동 | Forge `rovo:agent` + Jira REST(api.asApp) |
| 카테고리 | Apps for Software Teams |
| 보너스 | Best Agents — Rovo/Assignable agents (`rovo:agent` 모듈) |
| 설치 링크·설치 안내 | README의 배포 절차 + Devpost 제출물의 Testing instructions |
| 5분 데모 영상 | `docs/video-script.md` |
| 영문 자료 | `docs/devpost-submission.md` (영문) |
