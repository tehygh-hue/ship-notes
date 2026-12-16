# 데모 영상 스토리보드 — Ship Notes (5분 이내, Codegeist)

영문 제출물이므로 화면 자막은 영문, 내레이션은 영문 권장(한국어로 하면 영문 자막 필수).

| 시간 | 화면 | 자막(영문) | 보여 줄 것 |
| --- | --- | --- | --- |
| 0:00–0:25 | Jira 백로그, 완료된 이슈 6개 | "Release notes fail because the work is missing context." | 버전 없는 이슈 1개, "Fix bug" 요약 1개를 화면에서 짚기 |
| 0:25–0:50 | 앱 설치 화면 → 권한 승인 | "One Forge app, two scopes." | 설치 링크 → 사이트 선택 → 승인 |
| 0:50–1:30 | Rovo 채팅에 "Audit which shipped issues are missing context" | "The agent audits before it writes." | `ready 4 / withGaps 2 / topGaps` 응답, 이슈 키 표시 |
| 1:30–2:30 | "Draft release notes for 2.4.0" | "Every bullet carries its issue key." | New/Improved/Fixed 초안, 이슈 키, "Before you publish" 목록 |
| 2:30–3:10 | 에이전트가 "post to SHIP-1?" 질문 | "It cannot post without confirmation." | 확인 전/후 대화, 댓글 생성 결과 |
| 3:10–3:40 | Jira 이슈 댓글 확인 | "Posted as a comment, in ADF." | 댓글 본문(불릿 유지) |
| 3:40–4:10 | `npm test` 실행 | "9 rules tests, including JQL injection." | 9 passing |
| 4:10–4:40 | 코드 화면 `src/core.js` 갭 규칙 | "Rules decide, the agent writes." | audit() 함수부 |
| 4:40–5:00 | 화면 정리 | "Ship with context." | 앱 이름·저장소 링크 |

**촬영 전 체크**

- [ ] `forge deploy -e development` 후 설치 링크가 비로그인 상태에서 열리는지(심사위원 조건)
- [ ] Rovo가 켜진 사이트에서 에이전트가 보이는지
- [ ] 데모용 Jira 프로젝트에 완료 이슈 6개(그중 갭 2개) 준비
- [ ] 영상은 유튜브 **공개(Public)** 로 업로드, 5분 이내
- [ ] 화면에 개인 사이트 URL·이메일이 과하게 노출되지 않게(심사용 사이트면 무방)
