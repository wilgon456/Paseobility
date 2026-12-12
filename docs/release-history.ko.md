# 릴리스 이력

## 2026-12-12 · 디자인 검사 결과 비교와 검수 안내 (v4.2.0)

- `cat-design`의 `--compare-findings <previous-out-dir>` 옵션으로 이전 검사에서
  저장한 JSON 결과를 이번 결과와 비교합니다. 새로 생긴 문제, 그대로인 문제,
  해결된 문제, 일부만 해결된 문제, 확인하지 못한 문제를 터미널과 Markdown에
  표시합니다. 여러 화면 너비에서 같은 문제가 나오면 요약에서 묶습니다.
  기존 건수 기준선과 픽셀 비교는 각각 따로 실행됩니다.
- 바뀐 화면 상태 확인, 수정 전후의 버그 재현, 인용 원문 확인, 저자가 고른
  글쓰기 예시 활용 방법을 스킬 안내에 구체적으로 적었습니다.
- `cat-share`는 일반 파일 전달에는 대화 첨부를, 기기 간 전달에는 비공개 Git을
  사용합니다. Orca 공개 링크를 명시적으로 요청하면 Orca 아티팩트로 전달합니다.

## 2026-12-10 · cat-god 줄임, 명시 호출 스킬은 frontmatter로 설정 (v4.1.0)

- `cat-god`, `cat-plan`, `cat-write`에 `disable-model-invocation: true`를
  넣었습니다. Claude Code가 이 스킬들을 스스로 불러오지 않으며, `/cat-god`,
  `/cat-plan`, `/cat-write`로 부르면 그대로 동작합니다. Codex 쪽은 이미
  `allow_implicit_invocation: false`였습니다.
- `cat-god` 본문은 네 단계입니다. 목표와 범위, 검사 명령과 기대 결과로 적은
  완료 기준, 기준마다 검사를 돌리며 작업, 실제 명령과 출력으로 보고. Claude
  Code에서는 `/goal <조건>`으로 완료 기준을 걸 수 있습니다. 본문은 180줄에서
  66줄로 줄었습니다.
- 작업 기록은 다른 세션·에이전트가 이어받을 때만 읽습니다. 독립 검토는 어려운
  작업에서만, 완료 기준 대비 빠진 것만 묻습니다.
- `cat-god`에서 뺀 것: 압축/지속 실행 구분, 학습 후보, 고정 비용 절,
  `change-boundary`, `debugging`, `planning-and-handoff`, `playbooks`,
  `review`, `spike`, `verification` 참조, 기록 도우미 `god-run.mjs`와 그
  테스트, `RUN.md` 템플릿. CI도 도우미 테스트를 더 돌리지 않습니다. 이유는
  [God 안내](paseo-god.md)에 있습니다.

## 2026-12-10 · 스킬 옛 흔적 정리, cat-design 크기 줄임 (v4.0.1)

- 스킬 본문 제목을 스킬 이름에 맞췄습니다(`# Paseobility God` 대신 `# cat-god`).
  `cat-god`은 `/cat-god`이나 갓모드로 부릅니다.
- `cat-design`, `cat-god`, `cat-research`, `cat-share`의 Runtime 절에서 Paseo
  분기를 뺐습니다. Orca를 쓰거나 하네스 기능 없이 진행합니다. `cat-god`의 독립
  리뷰에서도 Paseo 실행 경로를 뺐습니다.
- `cat-research`는 `paseo-help`를, `cat-god`은 `paseo-advisor`와
  `paseo-committee`를 더 가리키지 않습니다.
- `cat-design`은 실제로 읽는 외부 자료만 남겼습니다. `ui-ux-pro-max`의 원본
  테스트, 데이터 검사 스크립트, JSON 목록 파일 4개와 `web-design-guidelines`
  안내 문서(고정한 `command.md`는 남김), 쓰지 않는 Hermes 파일 2개를 뺐습니다.
  스킬 크기는 4.7MB·157개 파일에서 3.1MB·123개 파일로 줄었습니다. CI도 뺀
  외부 테스트를 더 돌리지 않습니다.

## 2026-12-10 · 스킬 6개로 정리, Paseo는 0.19.1에서 동결 (v4.0.0)

- 스킬 이름이 `ps-<이름>`에서 `cat-<이름>`으로 바뀌었습니다(`/ps-god`은 이제
  `/cat-god`). 직접 써 둔 프롬프트나 설정의 옛 이름은 새 이름으로 바꾸세요. 설치
  스크립트를 다시 실행하면 설치하는 스킬의 옛 `ps-<이름>` 설치본을 백업으로 옮기고
  Claude 링크를 지웁니다.
- `ps-orchestration`, `ps-cua`, `ps`, `ps-spyware-check`, `ps-browser`, `ps-multi`,
  `ps-agent-cleanup`, `ps-project`, `ps-toss`를 뺐습니다. 이유와 스킬을 넣고 빼는 기준은
  [범위](scope.ko.md)에 있습니다. 설치 스크립트를 다시 실행하면 이 스킬들의
  설치본을 백업으로 옮기고 설치 스크립트가 만든 Claude 링크를 지웁니다. 자기
  이름을 적지 않은 사본은 그대로 두고 경고합니다.
- `ps-cua`와 함께 Cua Driver 설치 스크립트와 doctor의 Cua·MCP 점검을 뺐습니다.
  설치 스크립트는 `--skip-cua-driver`, `--allow-host-runtime`, `-SkipCuaDriver`,
  `-AllowHostRuntime`을 더 받지 않고, doctor는 `--check-mcp`, `--cua-bin`,
  `--cua-bin-dir`을 더 받지 않습니다. doctor JSON 스키마는
  `paseobility-doctor/v2`가 되었고 `cua`, `mcp`, `manual_e2e` 항목이 빠졌습니다.
- `cat-design`, `cat-god`, `cat-plan`, `cat-research`, `cat-write`에서 전문 스킬
  확인 단계를 뺐습니다. 이 단계는 빠진 목록 스크립트에 기대고 있었습니다.
- `cat-god`의 실행 기록·독립 리뷰 세부 절차를 references로 옮겼습니다.
- Paseo 지원을 0.19.1에서 동결했습니다. 매시간 돌던 호환 확인 예약 실행을
  껐습니다.
- README를 줄였습니다. 검증 기록과 스킬별 설명이 있는 v3.2.2 README는
  [readme-v3.ko.md](readme-v3.ko.md)로 보관합니다.

## 2026-12-04 · Paseo 0.19 호환 및 개발 의존성 업데이트 (v3.2.2)

- 플러그인이 Paseo 0.19.0과 0.19.1을 지원합니다. 두 버전 모두 배포된 컴파일러와
  SDK를 사용한 검사, 버전이 다른 앱과 데몬의 조합 검사, 격리된 데몬에서의 실제
  RPC 호출 검사를 통과했습니다. (#69)
- GitHub Actions의 각 액션을 Node 24 기반 버전으로 올렸습니다. 테스트는 계속
  Node 22에서 실행합니다. 플러그인 개발에 쓰는 React Query, Node 22 타입,
  semver를 업데이트하고 ws와 terser의 보안 취약점을 해결했습니다. (#84)

## 2026-12-03 · ps-multi 작업 범위를 등록된 컴퓨터로 제한 (v3.2.1)

`ps-multi`에서 “내 컴퓨터들”이나 “모든 PC”를 요청하면 Orca 또는 Paseo의
비공개 등록 목록에서 `hosts`에 표시되는 컴퓨터만 대상으로 삼습니다.
읽기 전용 점검에도 같은 규칙이 적용됩니다. 이름을 지정한 컴퓨터가 목록에
없으면 등록 방법을 안내하고, 등록된 컴퓨터의 작업을 계속합니다.

## 2026-12-03 · Orca 백엔드, 설치 링크, 설치 기록 (v3.2.0)

- `ps-multi`는 Orca에서 호스트를 찾고 셸 명령 결과를 기록하며, 보호
  규칙을 적용해 호스트 상태와 정리 후보를 확인합니다. (#80)
- `ps-agent-cleanup`은 Orca 작업 공간 정리를 미리 보여주고 승인받은
  워커의 리소스를 해제합니다. 채팅 기록이 삭제될 수 있는 작업 공간
  정리 적용은 차단합니다. (#79)
- `ps-orchestration`은 Orca 워커로 접근법을 비교할 수 있으며,
  `ps-toss`에는 Orca 에뮬레이터 안내가 추가됐습니다. (#77)
- macOS와 Linux에서 `--with-claude`는 기존 복사본을 백업하고
  `~/.agents/skills`의 설치본을 가리키는 상대 링크를 만듭니다.
  별도 복사본은 `--claude-copy`로 유지할 수 있습니다. Windows는
  기존처럼 복사본을 설치합니다. (#78)
- 설치기는 교체 전에 파일 차이를 표시하고 파일별 SHA-256을
  `~/.paseobility/updates/installed.json`에 기록합니다. doctor는
  파일 해시와 Claude 링크를 검사합니다. Unix 설치기는 Perl 대체
  경로를 지원합니다. (#78)

## 2026-12-03 · Orca 기본 연동과 Paseo 호환 (v3.1.0)

- Orca 세션에서는 작업에 맞는 내장 브라우저, 네이티브 GUI, 워커 스킬을
  사용합니다. 외부 사이트를 다룰 때는 Ego Lite가 기본입니다.
- 프로젝트 준비는 Orca 환경 레시피를 먼저 확인합니다. 제품 조사는 현재
  버전의 내장 가이드와 CLI 스키마를 읽고, 카탈로그는 역할이 겹치는 스킬을 표시합니다.
- 요청하면 사용자의 Orca 계정으로 열람용 보고서 링크를 공유할 수 있습니다.
  기기 간 파일 다운로드에는 기존 경로를 사용하는 비공개 Git 공유 절차를 쓸 수 있습니다.
- Orca 계약 검사는 직접 참조하는 명령과 내장 스킬을 확인합니다. Paseo
  플러그인 호환 범위는 그대로 유지됩니다.

## 2026-12-03 · 멀티 호스트 정리에서 Orca 보호 (v3.0.2)

`ps-multi`는 POSIX와 Windows에서 Orca 앱, 터미널 호스트와 그 하위
프로세스를 정리 후보에서 제외합니다. Windows에서는 `Orca.exe`를 선택하면
`taskkill /T`로 Orca 프로세스 트리 전체가 종료될 수 있었습니다.

Node CLI는 심볼릭 링크로 호출해도 실행됩니다(#71). `design-check`는
텍스트가 패널 가장자리에 닿거나 패널 안에 큰 빈 공간이 있으면
경고합니다(#72). macOS의 Codex Seatbelt 환경에서는 헤드리스 브라우저를
띄우기 전에 중단하고 화면을 렌더링할 수 없는 이유를 안내합니다(#74).

플러그인은 검증을 마친 Paseo 0.17.3을 지원합니다(#68). 실제 런타임
호환성 검사는 Paseo 패키지의 공개 진입점으로 모듈을 불러오며(#70),
별도로 실행한 전체 CI 결과는 검사한 자동화 PR 커밋에 표시됩니다(#73).

## 2026-11-14 · v3.0.1 정식 공개

상주형 봇, Discord 게이트웨이, 봇 콘솔과 해당 테스트·문서를 별도 비공개
프로젝트로 분리했습니다. 공개 CI는 스킬팩과 스킬 선택 플러그인을 독립적으로
검사합니다. 기존 운영 서비스와 개인 상태는 그대로 두었으며, 멀티 호스트
어댑터의 봇 운영 호스트 보호 규칙도 유지합니다. 옛 봇 문서 링크는 분리
안내로 남겼습니다.

15개 스킬과 `ps` 카탈로그, 짧아진 호출 이름, 검증한 Paseo 사전 버전 허용,
매시간 호환성 감시를 함께 제공합니다. [릴리스 검증 기록](release-validation-3.0.1.md)에
실제 0.16.0-beta.2 데스크톱 선택기, 새 세션의 스킬 인식, 반복 가능한
v2→v3 이전 설치와 남은 플랫폼 검증 범위를 정리했습니다.

## 2026-11-11 · 화면 점검마다 Windows 기본 앱 설정 창이 뜨던 문제 수정 (v3.0.1)

Windows의 Ego Lite는 따로 실행될 때마다 1초 안에 시스템의 「기본 앱」 설정
창을 엽니다. `--headless`와 `--no-default-browser-check`를 주거나, `Local
State`에 값을 미리 넣거나, 프로필을 다시 써도 막히지 않았습니다(Ego 0.6.2.8).
`SOFTWARE\Policies\Chromium` 정책은 관리자 권한이 있어야 넣을 수 있습니다.
`ps-design`의 `design-check`가 실행할 때마다 Ego를 먼저 띄웠기 때문에,
에이전트가 화면을 고치며 점검을 반복하면 점검할 때마다 설정 창이 하나씩
떴습니다.

이제 `design-check`와 paseo-bot 플러그인의 브라우저 테스트는 Windows에서 Ego를
자동으로 고르지 않고 Chrome이나 설치된 Playwright Chromium을 씁니다.
`DESIGN_CHECK_BROWSER`나 `CHROME_PATH`로 직접 지정한 브라우저는 그대로 씁니다.
Ego만 설치된 PC에서는 이유와 한 번만 하면 되는 해결 방법(`npx playwright
install chromium`)을 오류 문구로 알려 줍니다. macOS의 선택 순서는 바뀌지
않습니다. 앞으로 만드는 도구에서도 같은 일이 생기지 않도록 Ego 참조 문서에
규칙을 적었고, 두 선택 순서를 테스트로 고정했습니다. `ego-browser` CLI로 하는
일반 Ego 작업은 영향을 받지 않습니다.

## 2026-11-11 · `ps-write` 한국어 윤문 규칙 추가

`humanize-korean`의 `quick-rules.md`와 `rewriting-playbook.md`를 원본 MIT 라이선스와 함께 동봉했습니다. `ps-write`는 한국어 초안을 다듬고 최종 점검할 때 규칙집을 적용합니다. 사용자가 준 한국어 원고를 고치거나 발견한 표현의 수정 방법이 불분명할 때는 처방집도 읽습니다. [고정 커밋과 라이선스](../skills/ps-write/vendor/humanize-korean/SOURCES.md)

## 2026-11-10 · 스킬 이름을 `paseo-<이름>`에서 `ps-<이름>`으로 변경 (v3.0.0)

필요할 때 읽는 로컬 스킬 카탈로그 `ps`를 추가했습니다. `/ps <작업>`은 여러 에이전트 홈을 실시간으로 훑은 짧은 목록에서 전문 스킬을 고르고 원본 `SKILL.md`를 읽습니다. `/ps list`는 목록만 보여줍니다. Node 20+ 표준 라이브러리만 쓰는 도우미가 충돌·호환성 주의 사항·앞부분 메타데이터 크기를 알려주며, 스킬 복사·설치나 캐시·사용 기록 저장은 하지 않습니다. 플러그인에는 `ps` 진입점만 등록하며 전체 로컬 스킬을 피커에 표시하는 일은 이번 범위에 포함하지 않습니다.

명시 호출 전용 `ps-plan`과 `ps-write`를 더해 전체 15개가 되었습니다. 기획은 1차 자료로 현황을 확인하고 수용 기준·단계·미결정 사항을 점검합니다. 작성은 출처와 독자가 바로 행동할 수 있는지를 확인하며, 직접 작성한 한국어 문체 지침은 한국어 출력 때만 읽습니다. 두 스킬은 접수·전문 스킬 확인·실행·증거 검증·보고 순서를 공유합니다. 기존 조사·디자인·God 스킬에도 로컬 목록을 한 번 확인해 전문 스킬을 최대 하나 읽는 단계만 추가했으며 기존 검증은 유지합니다. 별도 런타임이나 의존성은 필요하지 않습니다.

스킬 12개의 이름이 짧아졌습니다. `/paseo-god`은 `/ps-god`, `/paseo-design`은
`/ps-design`입니다. 접두사가 달라져서 Paseo 자체 스킬(`paseo-advisor`,
`paseo-loop` 등)과도 구분됩니다. Paseo 자체 스킬의 이름은 그대로입니다.
바뀐 것은 스킬 이름뿐입니다. 스크립트 파일명(`paseo-share.js`), 비공개
`paseo_share` 저장소와 그 안의 커밋 작성자 정보, `paseo-multi`의 등록부·캐시·
터미널 이름은 그대로라서 기존 공유 파일, 호스트 등록부, 실행 중인 작업이 계속
동작합니다.

기존 설치본 옮기기:

- **설치 스크립트:** `--migrate-skills`(PowerShell은 `-MigrateSkills`)를 붙입니다.
  `ps-<이름>`을 설치한 뒤 확인된 옛 `paseo-<이름>` 폴더를 백업 폴더로 옮기며,
  직접 고친 내용도 그 안에 남습니다. 옵션 없이 설치하면 옛 폴더가 남고 경고가
  나옵니다. 두 벌이 함께 있으면 설명과 지침이 모두 이중으로 실립니다.
- **플러그인 업데이트 버튼:** v2.12.13 이하 설치본은 버튼으로 이 버전에 올라올
  수 없습니다. 옛 업데이트 코드가 `paseo-`로 시작하는 이름만 받아서 "Invalid
  skill name"으로 멈추고 이전 스킬을 복구합니다. 설치 스크립트를 한 번
  실행하세요. v3.0.0부터는 버튼도 옛 폴더를 백업으로 옮깁니다.
- **개인 설정:** Paseo의 `appendSystemPrompt`, 저장해 둔 프롬프트, 다른
  에이전트의 비활성화 목록처럼 스킬 이름을 적어 둔 곳은 직접 바꿔야 합니다.

Windows 설치 스크립트 변경은 개발용 Mac에 PowerShell이 없어 직접 실행해 보지
못했습니다. 셸 설치 스크립트와 플러그인 업데이트 코드는 테스트가 있습니다.

## 2026-11-06 · 기존 플러그인 업데이트 교체 오류 수정 (v2.12.13)

이미 등록된 ID에 `paseo plugin add`를 호출하면 거부되는데, 기존 업데이트와 복구
코드가 모두 이 호출로 덮어쓰려고 했습니다. 이제 관리형 Git 설치본을 먼저
백업하고 해당 플러그인만 등록 해제한 뒤, 고정된 릴리스를 설치해 실행 상태를
확인합니다. 활성화에 실패하면 보존한 소스와 스킬을 복구합니다. 동시 변경이나
응답 유실이 있으면 다른 변경을 지우거나 불확실한 동작을 반복하지 않습니다.
디렉터리 방식으로 등록한 개발 체크아웃은 수정하지 않습니다.

구형 설치본의 업데이트 버튼을 쓰려면 먼저 설치된 작업 실행 파일에도 이 수정을
적용해야 합니다. 새 릴리스만 올려서는 기존 실행 코드가 바뀌지 않습니다.
지정된 네 PC에는 배포 과정에서 이 선행 수정을 적용했습니다.
Paseo 데몬과 에이전트는 재시작하지 않습니다.

## 2026-11-06 · Ego 복구 규칙, Paseo 0.15 호환성과 Cua 업데이트 (v2.12.12)

Ego의 타임아웃·선택자 오류·컨텍스트 유실을 이유로 Chrome으로 자동 전환하지
않도록 브라우저 복구 규칙을 명확히 했습니다. 정해진 디자인 검사와 일반 브라우저
작업도 구분합니다. 플러그인은 Paseo 0.12.x–0.15.x를 지원하며, 공개된
0.13.2·0.14.0·0.15.2 컴파일러와 SDK 및 구형 데몬·신형 컨트롤러 조합을 확인했습니다.

Cua 설치 핀은 0.39.0입니다. 정상 동작하는 기존 드라이버는 재사용하므로 스킬
설치가 런타임을 임의로 업그레이드하지 않습니다. 복구 안내는 설치 파일뿐 아니라
실행 중인 데몬의 버전·커밋도 확인합니다. Doctor의 MCP 표준 입출력을 UTF-8로
고정하여 한국어 Windows에서 정상 응답을 실패로 진단하던 문제를 수정했습니다.
선택형 설치 안내는 Playwright Core 1.65.0과 Playwright CLI 0.1.23(Node 20 이상)을
사용합니다. CloakBrowser는 0.7의 라이선스 키 요구로 0.6.3을 유지합니다.

이미 병합된 선택형 Paseo Bot의 Discord 작업 제어·권한 처리·용량 제한 사용자
기억 기능도 포함합니다. [Discord 안내](paseo-bot-discord.md)와
[기억 기능 안내](paseo-bot-memory.md)를 참고하세요. 스킬 설치로 해당 서비스가
자동 활성화되지는 않습니다.

[호환성 근거와 한계](compatibility-0.15.2.md),
[의존성과 여러 PC 적용 기록](dependency-validation-2026-11-06.md)을 남겼습니다.
새 에이전트의 브라우저 선택과 실제 네이티브 GUI 동작은 사용자 검증 대상입니다.
설치는 Paseo를 업그레이드하거나 재시작하지 않습니다.

## 2026-10-29 · 해외 사용자에게 플러그인 화면을 영어로 (v2.12.11)

Paseobility 플러그인은 paseo.sh에서 전 세계에 공개되어 있는데, 일부 문구는 한국어로만
나왔습니다. 이제 업데이트 진행 상황, 업데이트 오류, 입력창 오류도 영어로 나오고, 앱 언어가
한국어일 때만 한국어로 나옵니다. 플러그인용 앱 언어가 없는 Paseo 0.12에서는 늘 한국어로
보이던 것을 기기 언어에 맞춥니다. paseo.sh에 올라가는 이미지는 스킬 12개가 모두 보이는 영어
화면으로 다시 찍었고, 선택 창에서 잘리던 영어 설명 몇 개를 줄였으며, 개인 컴퓨터 이름이 찍힌
예전 스크린샷은 패키지에서 뺐습니다.

## 2026-10-28 · 리서치 스킬, 디자인 비교, Windows·macOS 보완 (v2.12.10)

새 `paseo-research` 스킬은 코드·이력·공식 문서 같은 원본 자료로 "어떻게, 왜, 호환되는가"를
답하고, 주장마다 확신 정도를 표시한 보고서 하나를 남깁니다. `design-check --compare`는 이전
실행과 화소를 비교해서, 화면이 바뀌면 안 되는 작업에서 화면이 달라지면 실패로 처리합니다.
디자인 시안은 실제 화면에서 비교하고 시안마다 보고서가 따로 남습니다. 브라우저 작업은 자주
가는 사이트의 메모를 남기고, 인계는 이미 있는 결과물을 가리키며, 긴 오케스트레이션은 결정
기록을 남깁니다. Windows·macOS 보완: npm으로 설치한 CLI와 `~/Applications`의 앱을 찾고,
PowerShell 5.1의 경로·JSON 문제와 올바른 사용법을 적었으며, 절대 경로로 도우미를 실행할 수
있게 했습니다. [무엇을 왜 가져왔는지](skill-specialization-2026-10-28.md).

## 2026-10-28 · Paseo God 작업 절차, 재현 우선 디버깅, 두 갈래 검토 (v2.12.9)

`paseo-god`는 조사·버그 수정·변경·배포 작업을 정해진 절차에서 시작합니다. 디버깅은 문제가
생긴 환경에서 실패를 바로 재현하는 명령부터 만들고, 같은 전제로 두 번 실패하면 다음 수정 전에
전제부터 시험합니다. 검토는 기준 커밋을 정한 뒤 "요청대로 했는가"와 "저장소 규칙을 지켰는가"를
나눠 보고, 실제로 돌려 확인한 지적만 남깁니다. 배포 절차는 PR, CI, 독립 검증, 머지, 배포,
실제 대상 확인까지 이어집니다. pstack과 mattpocock/skills(MIT)의 방식을 참고했습니다.
[Paseo God 안내](paseo-god.md).

## 2026-10-28 · macOS·Linux에서 감독기 사용 시 GUI 상태 조회 수정 (v2.12.8)

macOS와 Linux에서 감독기가 `supervisor.json`을 다른 사용자도 읽을 수 있는 권한으로 만들었고,
본인 전용 상태 파일만 받아들이는 GUI는 그 때문에 모든 상태 조회에 실패했습니다. 이제 감독기는
상태·로그·잠금 파일을 `0600`으로 만들고, 예전 버전이 남긴 파일의 권한도 좁힙니다. 실제 Mac에
launchd 에이전트를 설치해 시험하다가 찾았습니다.

## 2026-10-28 · 한국어 Windows에서 감독 상태 조회 수정 (v2.12.7)

한국어처럼 UTF-8이 아닌 코드 페이지로 출력하는 Windows에서 `supervise status`가 실패하던
문제를 고쳤습니다. 보호 서비스 상태는 `sc.exe`가 번역하는 라벨이 아니라 번역되지 않는
값으로 판정합니다.

## 2026-10-28 · 어떤 컴퓨터에서든 도는 Paseo 봇: macOS·Linux·Windows (v2.12.6)

이제 봇 본체가 Windows에 있다고 가정하지 않습니다. 상주 감독기가 macOS와 Linux에서도
같은 방식으로 돕니다. 종료 시 재시작, 멈춤 감지, 정상 종료 요청, 경보가 모두 똑같이
동작합니다. `supervisor.py install --apply`는 launchd 에이전트나 systemd 사용자 서비스를
등록하며 관리자 권한이 필요 없습니다. GUI 플러그인은 새 `gui-bridge.sh`로 맥·리눅스 봇에
붙고, 플러그인과 봇이 같은 컴퓨터에 있으면 SSH 없이(`"host": "local"`) 붙습니다. 화면에는
실제 봇 호스트 이름이 나옵니다.
[Paseo 봇](paseo-bot.md#resident-supervisor-opt-in-macos-linux-and-windows).

## 2026-10-28 · 보호 서비스 설치 안내 개선 (v2.12.5)

`supervise install-service -Apply`는 UAC 승인 창에서 거절하거나 창을 닫았을 때
그렇다고 분명히 알리고, 아무것도 바뀌지 않았다고 안내합니다. Windows 테스트는
보호 서비스를 경고 없이 빌드하는지, 설정 검사가 잘못된 값을 거부하는지,
`-Apply` 없는 설치 스크립트가 계획만 보여 주는지 확인합니다.

## 2026-10-28 · Paseo 봇 보호 서비스와 멈춤 감지 (v2.12.4)

Windows 봇 감독기는 이제 종료된 서비스뿐 아니라 응답하지 않는 서비스도 다시
띄웁니다. 서비스가 한 번이라도 심장박동을 남긴 뒤 15분 넘게 조용하면 재시작합니다.
재시작할 때는 먼저 안전한 지점에서 멈추라고 요청하고, 30초 안에 따르지 않을 때만
강제로 종료합니다. 계속 죽거나 멈추면 Windows 알림을 띄우고 GUI 상태를 "확인 필요"로
바꿉니다. `supervise restart`는 작업이 없을 때 새 코드를 다시 읽으며, 실패로 세지
않습니다. 새로 추가한 선택형 Windows 서비스 `PaseoBotGuardian`
(`supervise install-service -Apply`, UAC 승인 한 번)은 서비스 관리자의 재시작 정책으로
감독기 자체를 지킵니다. 사용자 세션과 사용자 권한으로 띄우며, 비밀번호를 저장하지 않고
콘솔 창도 띄우지 않습니다. [Paseo 봇](paseo-bot.md#resident-supervisor-opt-in-macos-linux-and-windows).

## 2026-10-28 · Paseo 업데이트 중에도 멈추지 않는 Paseo 봇 (v2.12.3)

Paseo 설치 프로그램은 봇이 쓰는 클라이언트를 잠깐 지웁니다. 이제 봇은 클라이언트가
없는 상황을 일시 장애로 보고 `transientGraceSeconds` 안에서 5, 10, 20, 40, 80초,
그 뒤로는 120초마다 다시 확인합니다. 상태 확인에 실패했다는 이유만으로 아직 일하는
에이전트를 멈추거나 보관하지 않고 워크트리도 지우지 않습니다. 작업은 `unknown`이
되고 결과에도 그렇게 적힙니다. 모든 실패는 실제 예외 문구를 봇의 stderr 로그에
남깁니다. 작업 에이전트는 봇이 도는 기기를 `PASEO_BOT_PROTECTED_HOSTS`로 전달받고,
`paseo-multi`는 그 기기의 Paseo 업데이트·교체·재시작을 거부하며 수동 업데이트를
안내합니다.

GUI 매니저는 대화마다 Paseo 워크스페이스를 새로 만들지 않고 하나를 함께 씁니다.
`managerIdleDays`(기본 7일) 동안 쓰지 않은 매니저는 보관하고, 다음 메시지가 오면
이전 대화를 맥락으로 넘겨 새 매니저를 띄웁니다. Windows에서는 상주 감독기
(`paseo-bot.ps1 supervise install`)를 선택해 설치할 수 있습니다. 감독기는 콘솔 창
없이 디스패처와 GUI 서비스를 몇 초 안에 다시 띄웁니다. [Paseo 봇](paseo-bot.md).

## 2026-10-25 · 디자인 판단과 AI slop 감소 (v2.12.2)

`paseo-design`에 중복 설명, 장식용 보조 레이블, 불필요한 카드와 습관적인
시각 효과를 줄이는 기준을 추가했습니다. 입력 레이블, 해석에 필요한 정보와
접근성 이름은 유지합니다. 레퍼런스를 구체적인 구도 결정으로 옮기고, 대표 화면을
먼저 검토한 뒤 위계·밀도·타이포그래피·모바일 배치 문제를 수정합니다. 업무 도구에
장식용 콘셉트를 강요하지 않으며 템플릿도 선택한 방향을 따릅니다.
[디자인 절차와 참고 자료](paseo-design.md).

직전 릴리스 이후 이미 병합된 제품 근거·시각 검토 절차, `paseo-god`의 계획·검증·
인계 개선, 플러그인 소개 이미지 변경도 포함합니다. 디자인 품질 향상은 통제된
비교 실험으로 입증하지 않았으며, 기존 호환성 기록의 검증 범위는 그대로입니다.

## 2026-10-24 · Paseo 0.13 대응 (v2.12.1)

플러그인이 Paseo 0.12.x와 0.13.x에서 모두 로드됩니다(`>=0.12.0 <0.14.0`).
Command Center 항목이 추가됐고, 0.13에서는 앱 언어를 따릅니다. 버전 화면과 스킬
선택 창은 Paseo 설정 화면·팝오버와 같은 구성으로 다시 만들어 스킬 아이콘, 설치 상태,
상태 배지, 키보드 선택을 지원합니다. 비공개 입력창
어댑터가 실패해도 버전 화면, 업데이트, `+` 메뉴는 그대로 동작합니다.
`paseo-multi`에 0.13 기본 연결 호스트 사용법을, `paseo-orchestration`에 보고와
완료 알림이 한 메시지로 합쳐진 점을 반영했습니다. CI는 문서와 스크립트의 모든
`paseo` 명령과 플래그를 기록된 CLI 표면과 대조합니다. Paseo 기본 스킬(handoff,
help, advisor, committee)과의 호출 경계를 설명문에 명시했습니다. `paseo-design`은
v2.12.0 이후 병합된 측정 수정을 포함합니다. [0.13.0 확인](compatibility-0.13.0.md).

## 2026-10-24 — Ego Lite 연동 (v2.12.0)

Ego Lite가 설치되어 있으면 일반 웹 작업에서 우선 사용합니다. 사용자 목표당
TaskSpace 하나와 기본 탭 `p1`을 여러 실행에서 재사용하고, 성공 시
`finish({ keep: [] })`로 정리합니다. API·제어권·오류 복구는 설치 버전의 안내를
따릅니다. Chrome을 지정하면 기존 창 어댑터를 사용합니다.
[Ego 실행 흐름과 검증 범위](../skills/ps-browser/references/ego.md).
v2.12.0에 포함된 변경입니다. 아래 v2.11.0 기록은 이전 Chrome 기본 정책입니다.

프레임·팝업·파일 업로드/다운로드와 네이티브 앱 연결 절차도 제공합니다.
선택 실행하는 `ego-smoke.py --live --out <새-폴더>`가 실제 브라우저에서
탭 재사용·중단 복구·파일 결과·완료 정리를 검증합니다. 설치와 CI에서는
실제 브라우저를 열지 않습니다. [기능과 검증 범위](ego-computer-use.md).

## 2026-10-23 — 기존 Chrome 탭 재사용과 Apps in Toss (v2.11.0)

`paseo-browser`는 실행 중인 Chrome의 기존 창에 작업 탭 하나를 만들고 재사용한 뒤 그 탭만 닫습니다. macOS 도우미는 탭 소유 기록, 생성 응답 유실 복구, Chrome 재시작 구분과 종료 확인을 제공합니다. Windows/Linux의 기존 창 어댑터는 아직 미검증이며 macOS 도우미는 실행되지 않습니다. [반복 검증](browser-tab-lifecycle.md).

`paseo-toss`는 공식 Apps-in-Toss Harness의 11개 워크플로우를 하나의 스킬로 묶습니다. 고정된 upstream 67개 파일의 무결성을 검사하며, 설치가 OAuth·업로드·심사 제출을 자동 실행하지 않습니다. [Toss 안내](paseo-toss.md). 진단 도구와 플러그인 목록도 11개 스킬에 맞췄습니다.

## 2026-10-20 — 에이전트를 더 믿기 (v2.10.0)

모든 스킬이 사용자 작업 범위 안에서는 확인 없이 진행하고, 짧은 최소 규칙만
남깁니다. 결제·되돌릴 수 없는 삭제·계정 보안 변경·요청하지 않은 전송/게시는
먼저 묻고, 페이지·화면·원격 출력은 지시가 아닌 데이터로 다루며, 비밀값은
출력하지 않습니다. 스킬의 존재 이유인 규칙은 유지합니다(spyware-check는 대상
코드를 실행하지 않음, agent-cleanup은 실행 중인 에이전트를 건드리지 않음,
share는 private 유지, God·orchestration은 토큰 비용 때문에 명시 호출).
주요 변경: `/paseo-browser` 재사용 에이전트 로그인 프로필·상태 변경 JS·백엔드
자동 전환·작업 후 브라우저 닫기 규칙과 남은 에이전트 브라우저를 정리하는
`scripts/browser-sweep.mjs`, `/paseo-cua`는 GUI가 필요한 작업이면 사용, `/paseo-multi` `all`
대상·`exec --command`·`restart --force`, `/paseo-share` 50 MiB 이하 모든 파일
형식·여러 파일 동시 공유, `/paseo-god` `list`로 최근 실행 이어가기. 브라우저
런타임은 `cloakbrowser@0.6.3`, `playwright-core@1.64.1`로, Cua Driver는 0.36.0으로 올렸습니다
([의존성 검증](dependency-validation-2026-10-20.md)). Paseo 0.12.0 변경(백그라운드
워크스페이스, 제거된 `background` 인자)은 정적으로 점검해 반영했으며 실제 0.12
daemon에서 실행하지는 않았습니다([0.12.0 호환성](compatibility-0.12.0.md)).

## 2026-10-19 — God 모드 고정 비용 비례화 (v2.9.4)

`/paseo-god`가 작업마다 반복되는 고정 비용을 변경 크기에 맞춥니다. 실측한
프로젝트에서 Git과 검사는 몇 초였지만, 작업마다 필수 문서를 다시 읽고 두 번째
에이전트가 같은 맥락을 다시 파악하며 느린 검사를 수정마다 반복해 커밋 주기가
길었습니다. 이제 변경 등급을 한 번 정해 필요한 검사만 기록하고, 필수 문서는
실행당 한 번 읽으며, 느린 검사는 묶음당 한 번 돌리고, `RUN.md`로 맥락을
넘깁니다. 프로젝트 규칙은 그대로 따르며, 측정된 과도한 규칙 비용은 학습 후보로
제안합니다. 자세한 내용은 [God 안내](paseo-god.md)를 참고하세요.

## 2026-10-15 수정 릴리스 — Windows·원격 Mac (v2.9.3)

설치된 스킬팩을 Windows PC 한 대와 원격 Mac 세 대에서 실제로 돌려 보다가
결함 세 가지를 찾아 시험과 함께 고쳤습니다.

- `/paseo-share`의 `list`·`latest`·`fetch`가 산출물 하나가 검증에서 떨어져도
  (예: 예전 판이 받던 `.mp4`) 통째로 실패하지 않습니다. 그 항목만 경고와 함께
  건너뛰고, 검증을 통과한 메타데이터만 씁니다.
- doctor가 꺼진 Cua 데몬을 `stopped`로 보고합니다. cua-driver 0.34.x는
  `status`에 종료 코드 1과 stderr로 답하는데, 이를 지원하지 않는 명령으로
  잘못 읽었습니다.
- `/paseo-multi`의 `exec --workspace ID`로 터미널마다 작업 공간을 요구하는
  데몬(Paseo 0.11.2: "workspaceId is required")을 지원하고, 실패하면 데몬이
  알려 준 이유를 그대로 보여 줍니다. 비밀이 든 실행은 끝나자마자 닫으세요.

macOS·Windows CI와 VAX_COM(Windows)·MAC_COM·mac_home·MAC_MINI 실기에서
확인했습니다.
## 2026-10-13 후속 보완 — 기존 9개 스킬 전체 (v2.9.2)

첫 수정은 정리·브라우저·Cua·디자인에 집중했습니다. 이번에는 Multi·조율·
프로젝트·공유·보안 검사도 공식 자료와 비교해 보완했습니다. 원격 에이전트
전체 페이지 조회, 작업 트리 인계·통합 검증, 모노레포 컨텍스트, 오류별 공유
재시도, 최신 스캐너 명령과 보고서 원문 제외를 반영했습니다. 별도로 추가된
God 워크플로는 기존 9개 검토 범위에 포함하지 않습니다.
[스킬별 범위·검증 기록](all-skills-validation-2026-10-13.md)에 출처와
로컬 검사, 남은 실제 실행 한계를 기록했습니다.

## 2026-10-13 업데이트 — 의존성 최신화 (v2.9.1)

- 브라우저 예제를 `cloakbrowser@0.6.3`, `playwright-core@1.64.1`으로 함께
  고정했습니다. Node 조건은 `^20.19.0 || >=22.12.0`입니다. ESM과 CommonJS를
  모두 지원하지만 예제는 동적 import를 유지합니다. 키 없는 무료 브라우저는
  macOS Chromium 145이며, 라이선스가 필요한 Chromium 154 채널과 구분합니다.
- 새 Cua 설치는 `0.34.1`, 불변 커밋
  `0c69d9a2c8abbb5051a2df4a23f0fa166d5385dc`을 사용합니다. 동작 입력은
  `element_token`을 사용하며, 표시용 미리보기와 입력을 위한 캡처를 구분합니다.
  패키지 설치기는 기존 동작 중인 드라이버를 계속 재사용합니다. 호스트 업그레이드는
  별도의 명시적 업데이트 요청으로 수행합니다.
- Vercel 인터페이스 지침의 오프라인 사본을 2026-10-05 커밋으로 갱신했습니다.
- 로컬 Apple Silicon Mac에서 새 브라우저의 입력·클릭·결과 재확인, 세 화면 크기
  캡처, 실패 후 브라우저 종료를 확인했습니다. 사용자가 요청한 Cua
  0.28.2 → 0.34.1 업그레이드는 OS 권한을 유지했고 버전·doctor·도구 스키마를
  확인했습니다. 새로운 네이티브 GUI 종단 검증이나 Windows/Linux 실행 결과는 아닙니다.

이번 로컬 v2.9.1 준비에는 정리 스킬 보완도 포함됩니다. 페이지 전체 상태와
정확한 workspaceId를 읽고, 미확인 상태·권한 대기·활성 자식을 보호하며,
정확한 ID로 요청한 뒤 바로 재확인합니다. 워크스페이스만 지정했을 때 다른
임시 에이전트를 함께 선택하던 문제도 고쳤습니다. CI는 스킬 카탈로그·메타데이터,
디자인 데이터·런타임, 스킬 폴더의 PowerShell까지 검사하며, 원본 저장소 전용
테스트는 이유를 명시해 건너뜁니다. 브라우저 예제는 접근성 로케이터와 결과
대기를 사용합니다. [보완 검증 기록](skill-improvements-2026-10-13.md)을 참고하세요.

[날짜별 검증 기록](dependency-validation-2026-10-13.md)을 참고하세요.
아래의 과거 업데이트 기록은 당시 버전과 검증 범위를 유지합니다.

## 2026-10-11 업데이트 — `/paseo-multi` (v2.9.0)

`/paseo-multi`는 Paseo로 연결된 PC를 이름으로 선택해 상태·에이전트를
확인하고, 원격 Bash·PowerShell 명령과 여러 PC 업데이트를 수행합니다.
동작 전에 실제 서버 ID를 확인하고, 재시작 전 작업 중인 에이전트를 보호하며,
원격 명령의 종료 코드까지 확인해 완료 여부를 구분합니다. 연결 정보는 이
패키지 밖의 개인 설정에 저장합니다. 새 Desktop 연결은 별도 등록이 필요하며
자동으로 발견하지 않습니다.

Paseo 0.11.2에서 Mac과 Windows를 각각 제어 컴퓨터로 사용해 Mac·Windows
대상에 읽기 전용 명령을 실행했습니다. 실행 기록으로 재조회하고 의도한
비정상 종료 코드까지 확인했습니다. 어댑터 테스트 12개는 두 제어 컴퓨터에서
모두 통과했고, 공통 Python 테스트 49개는 macOS에서 통과했습니다. 명령 전
실행 기록 저장, Windows JSON의 UTF-8 처리, 너무 긴 Windows 명령의 사전
차단을 적용했습니다. Linux는 미검증이며 한글 캡처에는 화면 공백이 추가될
수 있습니다. [날짜별 검증 기록](paseo-multi-validation.md)을 참고하세요.
아래의 기존 호환성 기록은 당시 확인 범위를 유지합니다.

이 스킬만 설치하려면:

```bash
./scripts/paseobility-init.sh --skill paseo-multi --no-context
```

```powershell
.\scripts\paseobility-install.ps1 -Skill paseo-multi
```

설치 뒤 [연결 안내](../skills/ps-multi/references/connections.md)에 따라 신뢰할
수 있는 PC 연결을 등록합니다. 설치 자체는 연결 정보를 가져오거나 PC를
조작·재시작하지 않습니다. 첫 호출 예시:

```text
/paseo-multi 등록된 PC들 상태와 작업 중인 에이전트 확인해줘.
```

## 2026-10-05 업데이트 — `/paseo-design`에 design-check (v2.8.3)

v2.8.2에서 더한 웹·앱 프론트 워크플로 `/paseo-design`을 v2.8.3에서 글 대신
증거 중심으로 다시 짰습니다.

- **프로젝트 규칙이 먼저입니다.** 저장소에 디자인 스킬·디자인 문서·토큰
  파일·UI 검사가 이미 있으면 그대로 따르고, 그 옆에 두 번째 `DESIGN.md`나
  팔레트를 만들지 않습니다.
- **`scripts/design-check.mjs`**가 주소나 HTML 파일을 375·768·1440px 폭으로
  헤드리스 크롬(Ego Lite를 먼저 쓰고, 다음으로 Chrome · Chromium · Playwright가
  내려받은 것 중 있는 것, Edge는 자동 선택하지 않음, npm 의존성 없음)에 그려
  놓고 잽니다. 넘침, 잘리거나 겹친 글자, 1px 단위의 왼쪽
  선·한 줄 컨트롤 어긋남, 들쭉날쭉한 간격, 카드 높이, WCAG 대비, 누름 크기,
  줄 끝에서 쪼개진 한글 단어, 한글 타이포그래피(글꼴 순서·자간·줄 길이),
  여백·글자 크기 가짓수, 흔한 AI 티(그라데이션·유리·왼쪽 색 막대·대문자
  꼬리표·아이콘 얹기·가운데 쌓기)에 더해 그림 비율, 키보드 초점 표시, 움직임
  줄이기 설정에서도 도는 애니메이션, 단추 안 글자 치우침, 섞인 아이콘 크기와
  단추 높이를 보고, 열린 shadow DOM 안도 잽니다. `--scheme light,dark`로 두
  테마를 함께 그립니다. 깨끗한 화면과 표시한 화면, 한눈에
  보는 판, 고치는 법이 달린 보고서(Markdown·JSON)를 남기고 오류가 남아 있으면
  exit 1입니다. `--baseline`은 옛 페이지의 기존 결함을 동결해 늘어날 때만
  막고, `--selftest`는 검사기 자체를 그 기계에서 증명합니다.
- **먼저 짜고, 그다음 잽니다.** 에이전트는 배치를 고르기 전에 화면의 일곱
  갈래 중 하나를 이름 짓고, `references/design-digest.md`(Anthropic
  frontend-design과 Hermes claude-design 요약)를 따르며, 찍힌 화면을
  `references/review-checklist.md`에 대어 보고, 오류 0을 보고한 뒤에야 UI
  작업을 끝냈다고 말합니다.
- `templates/DESIGN.md`는 `designmd lint`를 통과합니다(점 붙은 `design.md`
  실행 이름은 Windows에서 아무 일 없이 성공으로 끝나므로, 되는 형태를
  스킬에 고정했습니다). 묶어 둔 가이드는 원문과 라이선스를 그대로 두고
  (`vendor/SOURCES.md`에 원본 커밋을 적음), Vercel Web Interface Guidelines는
  오프라인 스냅샷으로 넣었습니다.
- CI가 macOS와 Windows에서 design-check 셀프테스트를 돌립니다.
- v2.8.4 : 화면 읽기 프로그램용으로만 남기고 눈에서는 숨긴 조상 안의 글자(폰에서
  숨긴 표 머리줄 같은 것)를 더는 겹친 글자로 세지 않습니다. 스킬 A/B 시험에서
  찾았고, 깨끗한 본보기에 이 경우를 넣어 묶었습니다. 아이콘 줄·번호 판·오른쪽 끝
  꼬리표·막대 안 단추·기울인 그림도 더는 정렬·카드 거짓 양성을 내지 않습니다.
- v2.8.4는 취향 규칙도 풉니다. 실제로 써 보니 금지가 지나치면 화면이 밋밋해져서,
  주제에서 콘셉트 하나를 잡고 새 화면은 세 방향을 그려 고르며, AI 티는 금지가
  아니라 습관으로 보고(`ai-*`는 경고가 아니라 참고) 밋밋함도 결함으로 봅니다.

아래 2026-09-30 CloakBrowser 기록은 이전 업데이트입니다. 더 아래 섹션은 역사
기록으로 그대로 둡니다.

## 2026-09-30 업데이트 — CloakBrowser 브라우저 기본, Paseo 0.10.2, Cua 핀 0.30.4

이 섹션은 당시 **7개 스킬** 패키지의 누적 변경을 기록합니다.

### `/paseo-browser` 기본 백엔드가 CloakBrowser로

- 기본 백엔드는 **CloakBrowser** — 고정된 `cloakbrowser` 패키지의 Playwright
  API로 감싼 stealth Chromium(`cloakbrowser@0.5.11`, `playwright-core@1.63.0`,
  Node >= 20)입니다. 일반 내비게이션, 읽기, 클릭/입력, 제한 대기, 읽기 전용 JS,
  스크린샷, 콘솔/네트워크 진단을 바로 실행할 수 있고, 레시피는 `finally`에서
  브라우저를 닫아 실패 시 누수를 막습니다.
- 고정 래퍼는 Paseobility 소유 런타임에서 동적 `import()`로 로드합니다. Paseo
  `browser_*`와 Microsoft Playwright CLI는 **선택형·명시적** 백엔드이며(각
  reference 파일에 백엔드 라벨 표기), CloakBrowser 실패 시 자동 대체하지 않습니다.
- 스킬 복사는 **문서 전용**: installer(임시 `--target-home` 포함)는 Node 패키지
  설치나 브라우저 다운로드를 하지 않습니다. 런타임은 명시적으로 설정합니다:
  런타임 디렉터리에서
  `npm install --save-exact cloakbrowser@0.5.11 playwright-core@1.63.0`,
  `CLOAKBROWSER_CACHE_DIR`는 그 안으로 한정.
- 로컬 검증(headless, 키리스 무료 바이너리): fixture 덧셈 페이지를 읽고
  `#a=7`, `#b=5`, `#compute`로 `12`를 만들었으며, 새 semantic snapshot으로
  확인하고 desktop(1280×720)·mobile(375×812) 스크린샷을 캡처했습니다. 오류
  경로(내비 실패, launch 이후 스크린샷 실패)는 0이 아닌 코드로 종료하면서도
  브라우저를 닫습니다. macOS에서 실행된 실제 바이너리는 **Chromium
  145.0.7632.109**(키리스 무료)이며, 최신 키드 빌드(macOS 151,
  Linux/Windows 152)는 **GitHub 발급 키로 1 동시 세션 무료**, 대규모는 유료이며
  이번에는 테스트하지 않았습니다.
- 한계: 외부 anti-bot/stealth 실측, headed 실행, Windows/Linux 런타임 확인은
  이번 업데이트에 없습니다. macOS만 해당.
- 현재 동작(이후 변경): 이제 JavaScript로 페이지 상태를 바꿀 수 있고, 재사용
  가능한 에이전트 로그인 프로필이 있으며, CloakBrowser가 실패하면 Paseo
  `browser_*`나 Playwright CLI로 전환하고 어떤 백엔드인지 밝힙니다.
  [`/paseo-browser`](readme-v3.ko.md#paseo-browser) 참고.

### Paseo 0.10.2 계약 확인(앱/소스), 라이브 데몬은 그대로

- 설치된 앱/CLI `0.10.2`는 최신 공식 `v0.10.2` 릴리스와 일치하며, 실행 중 데몬은
  **재시작하지 않았고** 여전히 `0.9.0-beta.2`를 보고합니다.
- `0.10.2`는 릴리스 노트 + 설치 앱 `app.asar`의 `TOOL_SPECS`(도구 61개,
  `profile` 인자 없는 `AGENT_FIELDS`) 계층에서 확인했으며, 새 `0.10.2` 데몬
  핸드셰이크로 확인한 것은 아닙니다. 자세한 내용은
  [`docs/compatibility-0.10.2.md`](compatibility-0.10.2.md).

### Cua Driver 소스 핀 0.30.4(호스트는 0.28.2 유지)

- Paseobility updater는 이제 Cua Driver **0.30.4**(immutable commit
  `bf6c76786d938070f4ecf1e44004752f69f518b8`)를 핀하며, **호스트는 동작 중인
  0.28.2를 유지**합니다 — 동작하는 기존 드라이버는 재사용하고 자동 업그레이드하지
  않습니다.
- 소스 검토된 installer 변경은 baked 버전, 철회 릴리스 가드(`0.28.3`), autostart
  보고 수정뿐이며, `--no-modify-path` / `-NoPathUpdate`, 데몬 미시작, Windows
  스테이징/롤백 동작은 유지됩니다. 새 0.30.4 GUI 검증은 주장하지 않습니다.
- 기존 Cua preview 기록과 테스트는 그대로이며(오프라인 스위트 여전히 통과),
  없는 성공을 만들어내지 않습니다.

이번 업데이트 검증은 로컬·오프라인입니다: 스킬 frontmatter, diff 검사, 오프라인
scanner/shell 스위트, 임시 홈 단일 스킬 설치. Windows는 GitHub Actions에서
실행됩니다.

---

## v2.8.1 — Windows Cua 설치 수정, 읽기 전용 doctor, 오프라인 테스트

v2.8.1은 Windows 전용 Cua Driver 설치 충돌을 고치고 읽기 전용 진단 helper와
오프라인 테스트를 추가합니다. Cua/Paseo 바이너리는 변경하지 않습니다.

- **Windows Cua 스테이징 수정(코드 수준).** `scripts/paseobility-cua-driver.ps1`은
  사설 스테이징 bin에 설치하고, 게시 전에 바이너리를 검증하며, 실행 파일 집합만
  게시하고 실패 시 이번 실행이 만든 파일만 롤백합니다. 실제 Windows 신규 설치는
  **재현하지 않았고** 오프라인으로만 검증됩니다
  ([플랫폼 검증](cua-platform-validation.md)).
- **읽기 전용 doctor.** `scripts/paseobility-doctor.py`(Python 3 표준 라이브러리)와
  얇은 `.sh`/`.ps1` 래퍼가 스킬 소스/설치 무결성, Paseo 버전/도달성, Cua
  버전/권한/데몬 상태를 서로 다른 상태로 보고합니다. `--json`은 허용 목록 필드만
  담고 `--target-home`은 격리 검사를 지원합니다. `--check-mcp`는 명시 시에만
  프로토콜/도구 탐색을 수행하며 GUI 결과가 아닙니다.
- **오프라인 테스트와 CI.** `tests/test_doctor.py`, `tests/test_e2e_assets.py`,
  네이티브 `tests/test_cua_driver_runtime.ps1`이 macOS·Windows CI에서 실행되고,
  installer가 선택한 `--target-home`을 doctor에 전달합니다. 두 doctor 래퍼 모두
  Python 3가 필요하지만 진단은 설치에 선택 사항입니다.
- **E2E 자산과 복구 reference.** `e2e/`에 정적 브라우저 fixture와 **수동** runbook용
  포그라운드 fixture 서버를 둡니다(자동 리포트 검증기 없음).
  `skills/ps-cua/references/recovery.md`는 제한적 재시도, 권한 흐름, 그리고
  `verify_state: unknown`이 통과가 아님을 정리합니다.

[Doctor와 테스트](readme-v3.ko.md#doctor와-테스트), [이번 릴리스 테스트](readme-v3.ko.md#이번-릴리스v281-테스트--위-기기-행과-별개) 참고.

---

## v2.8.0 — Cua Driver 스킬 추가

v2.8.0에서 `paseo-cua`를 추가했습니다. 이 스킬은 사용자가 **trycua Cua Driver로
네이티브 데스크톱 앱을 직접 구동**하도록 명시 요청할 때만 쓰며, 일반 웹 UI는
`paseo-browser`, 일반 코딩·셸 작업은 다른 스킬이 담당합니다. 패키지 installer가
`paseo-cua` 또는 전체 패키지 설치 시 드라이버를 자동으로 준비합니다. 스킬 자체는
아무것도 설치하지 않으므로, 런타임 없이 수동 복사된 경우에는 설치를 약속하지 않고
사전조건과 복구 안내만 보고합니다.

### Cua Driver 런타임 자동 설치

`paseo-cua`를 선택하거나 전체 패키지를 설치하면 installer가 trycua Cua Driver
런타임도 함께 준비합니다. 다른 스킬만 선택하면 드라이버 부수 효과가 없습니다.
이미 동작하는 드라이버가 있으면 다시 설치하지 않고 재사용하며 자동
업그레이드하지 않습니다.

- 고정 소스: trycua/cua `6d6c734c127025fb39ad5d585a10382808b39dc1` 커밋
  (`cua-driver-rs-v0.36.0` 릴리스 태그), Cua Driver `0.36.0`. 이 고정값은
  소스/스키마 검토 계층이며, 아래 검증 기록에서 E2E로 실행된 마지막 버전은
  여전히 `0.28.2`입니다. 동작하는 기존 드라이버는 재사용하고 자동 업그레이드하지
  않습니다.
- 설치 스크립트는 고정 커밋에서 내려받아 임시 디렉터리에서 실행합니다
  (`curl | bash` 금지). 위임 대상인 `_install-rust.sh`, `_install-common.sh`(및
  Windows `install.ps1`, `_install-common.psm1`)도 함께 받아 롤링 URL을 실행하지
  않게 합니다.
- `--skip-cua-driver` / `-SkipCuaDriver`: 런타임을 건너뛰고 스킬만 복사합니다
  (문서 전용·오프라인).
- 사용자 지정 `--target-home` / `-TargetHome`이면 실제 호스트 런타임은 기본적으로
  건너뛰고 이유를 로그로 남깁니다. `--allow-host-runtime` / `-AllowHostRuntime`은
  스킬 `--target-home`이 사용자 지정일 때도 실제 호스트 런타임 설치를 허용합니다.
  드라이버는 항상 정상 호스트 위치에 설치되며, macOS에서는 여전히
  `/Applications/CuaDriver.app`과 `~/.cua-driver`에 기록하므로 샌드박스가 아닙니다.
- 드라이버 단계는 macOS에서 코드 서명을 검증하고, PATH를 수정하지 않으며
  (`--no-modify-path` / `-NoPathUpdate`), 셸 rc와 MCP 설정을 건드리지 않습니다.
  고정 installer는 릴리스 해석·다운로드와 오래된 데몬 중지만 하며 데몬을 시작하지
  않습니다([`install.sh`](https://github.com/trycua/cua/blob/6d6c734c127025fb39ad5d585a10382808b39dc1/libs/cua-driver/scripts/install.sh),
  [`_install-rust.sh`](https://github.com/trycua/cua/blob/6d6c734c127025fb39ad5d585a10382808b39dc1/libs/cua-driver/scripts/_install-rust.sh)).
  명시적 `CUA_DRIVER_RS_VERSION=0.36.0` 고정은 installer의 baked 버전보다
  우선하며, 고정 installer는 철회된 릴리스(`0.28.3`)를 거부합니다.
- 런타임 단계가 실패하면 installer는 0이 아닌 코드로 종료하고, 스킬은 복사되었
  지만 런타임 설정이 실패했음(설치가 불완전할 수 있음)을 알립니다.
- macOS Accessibility·Screen Recording 권한은 사람이 직접 부여합니다.
  바이너리 설치와 권한 준비 완료는 다릅니다.
- Cua Driver는 제품 텔레메트리가 **기본 활성화**되어 있습니다(installer는 이
  설정을 바꾸지 않습니다). 직접 확인·해제할 수 있습니다:
  `cua-driver telemetry status` / `cua-driver telemetry disable`. Paseobility는
  이 설정을 변경하지 않습니다. 수집 범위는 독립적으로 감사하지 않았습니다 —
  [플랫폼 검증 상태](cua-platform-validation.md) 참고.
- `cp -R` / `Copy-Item` 수동 복사는 문서만 복사하며 Cua Driver 런타임을 자동
  설치할 수 없습니다.

현재 패키지는 **11개 스킬**입니다. [`/paseo-toss`](paseo-toss.md)는 공식 Apps-in-Toss Harness의 기획·생성·개발·폰 테스트·출시 점검 흐름을 제공합니다. 콘솔 OAuth와 선택적 실기기 디버거 설정은 스킬 설치와 별개입니다. `/paseo-god`는 명시 호출로 실행·검증·재개하는 v0 워크플로입니다. 검증 범위는 [God 안내](paseo-god.md)에 따로 기록합니다. CLI·MCP 도구 규격 호환성은 기존 6개 스킬에 대해
v2.7.0 시점에 확인했고 [호환성 보고서](compatibility-0.9.0-beta.2.md)에
기록되어 있으며, 이 보고서는 **`paseo-cua`, `paseo-design`, `paseo-multi`, `paseo-god`를 포함하지 않습니다**. 6개 스킬 기록을
그 뒤에 추가된 스킬까지 검증한 것으로 해석하면 안 됩니다. `paseo-cua`는 **preview / 제한 검증**
단계로, 넓은 범위의 안정적인 Mac·Windows 지원이 아닙니다. 직접 검증된 경계는
2026-09-21 Apple Silicon macOS 26.6.2 한 대(Cua Driver 0.28.2)이고, Intel macOS와
Windows, 격리된 upstream PR 빌드에 대한 **사용자 보고** 사례는 날짜별 매트릭스와 함께
[Cua 플랫폼 검증 상태](cua-platform-validation.md)에 정리되어 있습니다. 2026-09-22
기준 요약은 아래 [검증 상태](readme-v3.ko.md#검증-상태)를 참고하세요.

| 스킬 | 사용 범위 |
| --- | --- |
| `/paseo-god` | 명시 호출 작업 모드: 완료 조건, 필요한 절차, 검증 근거와 작업별 재개 |
| `/paseo-orchestration` | 명시 요청한 다중 에이전트 조율 또는 비교·토너먼트 |
| `/paseo-project` | 요청한 프로젝트 요약·인수인계(`.paseobility` context 갱신 포함) 또는 초기 설정·환경 수정 |
| `/paseo-browser` | 설치된 Ego Lite의 TaskSpace 하나 또는 지정한 기존 Chrome 탭 재사용. 사용자 탭 보존과 완료 정리 검증 |
| `/paseo-cua` | 작업에 네이티브 앱 GUI가 필요할 때 trycua Cua Driver로 구동 |
| [`/paseo-design`](paseo-design.md) | 웹·앱 프론트: 프로젝트 규칙과 제품 근거, 작업 규모에 맞는 브리프, 렌더 화면 검수와 `design-check` 측정 오류 0 확인 |
| `/paseo-agent-cleanup` | 선택한 테스트 에이전트·workspace 정리 |
| `/paseo-multi` | 선택한 원격 PC의 상태·에이전트 확인, 명령 실행과 업데이트 |
| `/paseo-share` | 개인 기기 간 산출물 공유 |
| `/paseo-research` | 코드·이력·공식 문서로 근거를 남기는 조사 |
| `/paseo-spyware-check` | 설치 전 저장소 정적 보안 검사 |

오케스트레이션과 God 모드는 `allow_implicit_invocation: false`를 유지하고, `paseo-cua`는 암시적 호출을 허용합니다.
프로젝트 스킬은 일반 코딩·세션 재개만으로 실행하지 않습니다.
비교/조율, 요약/설정의 상세 지침은 선택한 모드의 reference만 읽습니다.

| 과거 스킬 | 통합 대상 |
| --- | --- |
| `paseo-agent-tournament` | `paseo-orchestration` 비교 모드 |
| `paseo-session-brief` | `paseo-project` 읽기 전용 요약 모드 |
| `paseo-project-bootstrap` | `paseo-project` 설정 모드 |
| `paseo-computer-use` | `paseo-browser` |
| `paseo-skill-save` | 제거됨; 개인 라이브러리 데이터는 보존 |

기존 설치 업데이트 시 다음 명령은 통합 전 스킬을 백업으로 옮깁니다.
`--with-claude` / `-WithClaude`는 Claude 설치본도 갱신할 때만 사용합니다.

```bash
./scripts/paseobility-init.sh --migrate-skills --no-context
```

```powershell
.\scripts\paseobility-install.ps1 -MigrateSkills
```

일반 복사·설치는 과거 이름을 제거하지 않습니다. 선택 설치에서는 해당
스킬의 이전 이름만 이동합니다. 이전 이름의 백업은 `--no-backup` 또는
`-NoBackup`이어도 남깁니다. unrelated skills와 private runtime은 건드리지
않으며, 이전 디렉터리의 이름/소유를 확인할 수 없거나 링크면 중단합니다.

---

## v2.6.0 업데이트 — Paseo 0.6.1 호환

v2.6.0은 당시 Paseo 0.6.1의 CLI와 내장 도구 스키마에 맞춰 8개 기능을
다시 점검하고, Paseo 런타임에 직접 연결되는 기능을 갱신합니다.

- orchestration/tournament는 구형 `paseo_*` 도구명을 제거하고
  `list_profiles` 우선 선택, profile materialization, `settings.modeId`,
  `settings.thinkingOptionId`, `settings.features` 흐름을 사용합니다.
- provider/model을 추측하지 않고 `list_providers`, `inspect_provider`,
  필요할 때만 `list_models`로 확인합니다.
- worktree workspace, supervised workspace scripts, agent notification,
  schedule 전체 lifecycle, heartbeat delete/recreate 의미를 반영했습니다.
- paseo-browser는 정식 `browser_*` 도구명, workspace 필수 조건, 연결된
  desktop browser host, 최신 stale-ref/error 복구 흐름을 반영했습니다.
- 기존 `/paseo-computer-use`는 실제 OS 전체 제어로 오해될 수 있어
  `/paseo-browser`로 이름을 바꿨습니다. installer는 과거 이름의 설치본을
  자동 삭제하지 않으므로 업데이트 후 기존 `paseo-computer-use` 디렉터리는
  별도로 제거해야 합니다.
- agent-cleanup은 최신 archive JSON인
  `{ agentId|workspaceId, status: "archived", archivedAt }`를 검증합니다.
  더 이상 존재하지 않는 `providerRelease` 필드를 요구해 정상 archive를
  부분 실패로 오판하지 않으며, `initializing` agent도 활성 상태로 보호합니다.
- project-bootstrap/session-brief는 Paseo version/daemon/project/workspace와
  `paseo.json` workspace script 상태를 읽기 전용으로 확인합니다.
- share/spyware-check는 daemon/MCP와 독립적인 로컬 helper라는 호환성 경계를
  명시했습니다. spyware receipt는 문서형 스킬에 선언된 외부 API와 credential
  이름도 실행 코드와 구분된 capability로 보존해 review gate를 유지합니다.

호환 기준은 [Paseo CLI](https://paseo.sh/docs/cli),
[MCP tools](https://paseo.sh/docs/mcp),
[workspaces/worktrees](https://paseo.sh/docs/worktrees),
[schedules](https://paseo.sh/docs/schedules)와 로컬 Paseo 0.6.1입니다.

---

## v2.5.2 업데이트

v2.5.2는 `/paseo-agent-cleanup`이 정상적인 idle Codex 세션을 상태만 보고
archive하던 안전 문제를 수정합니다.

- 인자 없는 실행은 이제 dry-run이며 기본 `.*` 전체 선택을 사용하지 않습니다.
- 무필터 `--auto`는 명확한 disposable/test/validation 표식이 있는 inactive
  agent만 대상으로 삼습니다. 일반 idle 세션은 이어서 사용할 수 있는 정상
  세션으로 보존합니다.
- 명시적 `--agent <id>` 또는 사용자 지정 `--pattern`으로 범위를 제한할 수
  있고, active agent와 승인되지 않은 workspace는 계속 보호합니다.
- archive 후 최신 JSON acknowledgement와 active 목록의 Paseo record 제거를
  함께 검증합니다.
- 검증 과정에서 history/timeline/resume을 열지 않으며 delete, stop, kill,
  lock-file 삭제, daemon restart를 수행하지 않습니다.

## v2.5.1 업데이트

v2.5.1은 `/paseo-share`의 에이전트 UX 회귀를 고칩니다.

- `/paseo-share`: top-level `help`와 `--help`가 설정·Git·GitHub·파일시스템 부수 효과 없이 usage를 출력하고 exit 0으로 종료합니다. 알 수 없는 명령은 기존처럼 nonzero입니다.

## v2.4.1 업데이트

v2.4.1은 `/paseo-spyware-check`의 macOS/Linux helper가 report 디렉터리나 필수 출력 파일을 만들지 못했을 때 성공으로 끝나던 문제를 수정합니다. 필수 I/O 실패는 즉시 nonzero로 종료하고, 선택형 외부 scanner의 실패는 `tools.log`에 기록한 뒤 나머지 검사와 fallback 정적 검사를 계속합니다.

## v2.4.0 업데이트

v2.4.0에서는 `/paseo-share`가 인증 계정의 private `paseo_share` 저장소를 안전하게 자동 준비했습니다. 당시 `/paseo-agent-cleanup`은 모든 비활성 agent를 자동 archive했지만, 이 동작은 v2.5.2에서 안전한 dry-run/명시적 선택 정책으로 대체되었습니다.

| 추가/보강 기능 | 역할 |
| --- | --- |
| `/paseo-share` | private `paseo_share`에 파일을 게시하고 공유 ID와 미리보기·다운로드 링크 반환. 다른 컴퓨터에서는 검증 후 자동 가져오기 |
| `/paseo-spyware-check` | GitHub URL이나 로컬 repo를 설치하기 전에 악성 install script, secret 접근, 원격 코드 실행, exfiltration, supply-chain 위험 신호를 읽기 전용으로 점검 |
| `/paseo-agent-cleanup` | 일반 idle 세션을 보존하고 명시적으로 선택되거나 disposable 표식이 있는 inactive agent만 archive. workspace는 승인 후 archive-only 방식으로 정리 |
| Installer backup | 기존 같은 이름의 skill 디렉터리를 덮어쓰기 전에 `skills-backups/` 아래로 자동 백업 |
| Report summary | spyware helper report에 `High / Medium / Info` count와 verdict hint 추가 |

`/paseo-spyware-check`는 로컬에 설치된 외부 오픈소스 scanner CLI를 호출하는 방식입니다. Paseobility는 해당 scanner의 바이너리나 룰셋을 저장소에 포함하거나 재배포하지 않습니다.

`/paseo-agent-cleanup`은 기본 dry-run으로 후보만 보여줍니다. 일반 idle 세션은 보존하고, 명시적 ID·사용자 지정 패턴·명확한 disposable/test/validation 표식 중 하나로 선택된 inactive agent만 archive합니다. running 등 활성 agent는 건드리지 않고, workspace cleanup은 승인 후 archive-only 방식으로만 처리합니다.

`/paseo-share`는 첫 실제 공유 요청에서 GitHub CLI 인증을 확인하고 `<로그인 계정>/paseo_share`를 private 저장소로 준비합니다. 다른 컴퓨터에서 같은 GitHub 계정으로 온보딩하면 기존 저장소를 안전 검사 후 재사용합니다. Forgejo나 다른 저장소는 명시적인 `setup <repo-url>`로 연결할 수 있습니다. 업로드한 파일은 모바일에서 링크로 바로 미리볼 수 있고, 다른 컴퓨터의 Paseo는 공유 ID를 이용해 자동으로 가져옵니다.

---
