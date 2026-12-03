# Orca 기본 연동 방안

작성: 2026-12-03 · 대상: Paseobility v3.0.1 → v3.1·v3.2 · 상태: 제안

## 목표

Orca 안에서 실행되는 에이전트(Claude, Codex, Orca 봇, Orca 워커)가 별도 우회 규칙 없이
Paseobility 스킬을 바로 쓰게 한다. Paseo에서의 동작은 바꾸지 않는다.

성공 기준:

1. 설치본에만 있는 로컬 패치가 0개다.
2. `~/.orca/bots`의 SOUL·`skill-routing.md`에서 "Paseobility 스킬을 이렇게 피하라"는 문장을
   지울 수 있다. 충돌·중복 표가 절반 이하로 준다.
3. Orca 봇을 거치지 않는 일반 Orca 세션과 워커에서도 같은 선택이 나온다.
4. Paseo 모드의 기존 테스트가 모두 통과한다.

## 현재 상태 (2026-12-03 확인)

- 설치 경로는 이미 공유된다. Orca는 `~/.agents/skills`를 공용 폴더로 쓰고 에이전트별 폴더에
  연결한다. Paseobility도 같은 폴더에 설치된다.
- 15개 스킬 본문에 Orca 언급이 0건이다. Orca용 규칙은 전부 `~/.orca/bots`에 있다.
- 설치본과 저장소가 어긋나 있다. `ps-multi`에는 Orca 보호 패치가 설치본에만 있고,
  `ps-design`·`ps-browser`에는 #72·#74가 설치본에 없다.
- Orca가 직접 제공하는 기능(`orca agent-context` 423개 명령, Orca 1.4.287 기준):

| 영역 | Orca 기능 | 겹치는 스킬 |
|---|---|---|
| 위임·병렬 | `orchestration` 스킬, `orca orchestration worker-start --agent … [--on <env>]` | `ps-orchestration`, `ps-god` 독립 검토 |
| 원격 컴퓨터 | `orca host list`, `--environment <server>`, 워커 `--on` | `ps-multi` |
| 정리 | `orca workspace cleanup preview/run`, `orchestration worker-list/release` | `ps-agent-cleanup` |
| 네이티브 GUI | `orca-computer-use` (macOS: 메뉴바·메뉴·Dock·대화상자 미지원) | `ps-cua` |
| 웹 화면 | `orca-cli` 내장 브라우저 (goto, screenshot, tab …) | `ps-browser` |
| 문서 공유 | `orca artifacts share` (HTML·MD) | `ps-share` |
| 예약·반복 | `orca automations` | Paseo 플러그인의 업데이트 확인 |
| 기기 테스트 | `orca-emulator`, `orca-emulator-android` | `ps-toss` 폰 테스트 일부 |

- Orca는 업데이트가 잦다(1.4.271 11/23 → 1.4.277 11/26 → 1.4.287 12/3).
  Paseo처럼 버전 범위를 관리하는 방식은 맞지 않는다.

## 설계 원칙

1. **Orca 우선, Paseo 호환.** Orca 세션이면 Orca 경로, 사용자가 Paseo를 지정했거나
   Paseo 세션이면 기존 경로를 따른다. Orca가 없는 환경의 동작은 그대로다.
2. **Orca 명령이 아니라 Orca 스킬을 가리킨다.** "`orchestration` 스킬을 따른다"처럼 쓰고
   명령 인자를 본문에 옮겨 적지 않는다. Orca 스킬은 `orca skills update`로 앱 버전에
   맞춰지므로 Orca가 바뀌어도 Paseobility는 그대로다.
   스크립트가 Orca 명령을 직접 불러야 하면 실행 전에 `orca agent-context --json`에서
   명령과 플래그가 있는지 확인하고, 없으면 실행하지 않고 멈춘다.
3. **겹치는 기능은 경계를 스킬 설명(description)에 적는다.** 모델은 두 스킬의 설명을 함께 본다.
   설명만 보고 고를 수 있어야 봇 규칙 없이도 같은 선택이 나온다.
4. **각 스킬은 따로 설치돼도 동작한다.** 공용 도우미 파일에 의존하지 않고, 스킬마다
   짧은 "실행 환경" 절을 둔다.
5. **개인 정보는 저장소에 넣지 않는다.** 호스트 IP, 사용자 결정, 봇 구성은 계속 `~/.orca/bots`에 둔다.

### 실행 환경 판별 (모든 스킬 공통 문장)

> 사용자가 Paseo를 지정했으면 Paseo 경로를 따른다. 그렇지 않고 Orca 세션
> (`orca` CLI가 있고 `orca status`가 runtimeReachable)이면 Orca 경로를 따른다.
> 둘 다 아니면 하네스 기능 없이 진행한다.

Orca가 에이전트에 넣는 환경변수(`ORCA_AGENT_SESSION_ID`, `ORCA_CLI_COMMAND` 등)는
빠른 판별에 쓸 수 있지만 Orca 내부 사항이다. 스크립트에서만 보조 신호로 쓰고,
최종 판단은 `orca status`로 한다.

## 스킬별 방안

| 스킬 | Orca 세션에서의 기본 동작 | 변경 규모 | 단계 |
|---|---|---|---|
| `ps-multi` | 대상은 `orca host list`(로컬, SSH 대상, Orca 서버). 실행 순서는 Orca 서버(`--environment`) → Orca SSH 대상 → 직접 SSH → Paseo 호스트. 상태 점검·업데이트 영수증과 병렬 실행은 이 스킬의 고유 기능으로 유지. Orca 프로세스 보호를 저장소에 반영 | 큼 | P0(보호), P2(전송 경로) |
| `ps-agent-cleanup` | `orca workspace cleanup preview`로 미리 보고, 사용자 확인 후 `run`. 끝난 워커는 `orchestration worker-list --terminal-state reclaimable` → `worker-release`. Paseo 에이전트 보관은 Paseo 모드에서만 | 중간 | P2 |
| `ps-orchestration` | 실행은 Orca `orchestration`에 맡기고, 이 스킬은 토너먼트·토론·교차 제공사 비교의 **방법**만 담당(다른 `--agent`로 워커를 띄운 뒤 비교·판정). 명시 요청에서만 동작 | 중간 | P2 |
| `ps-god` | 장기 실행의 독립 검토를 "다른 제공사 에이전트"로 일반화. Orca에서는 `orchestration` 워커(읽기 전용 지시, 다른 `--agent`), Paseo에서는 기존 방식 | 작음 | P1 |
| `ps-cua` | 기본은 `orca-computer-use`. Cua는 Orca가 지원하지 않는 화면(macOS 메뉴바·메뉴·Dock·대화상자)이거나 사용자가 고를 때 사용 | 작음 | P1 |
| `ps-browser` | 용도로 나눈다. 로컬 개발 화면 확인·사용자에게 Orca 창에서 보여줄 때는 Orca 내장 브라우저. 외부 사이트·로그인·콘솔·긴 자동화는 Ego(현재 기본값 유지). Paseo `browser_*` 내용은 Paseo 참고 문서로 분리 | 작음 | P1 |
| `ps-share` | 바이너리·큰 파일·다른 컴퓨터로 가져올 파일은 `ps-share`. 보고서처럼 보기만 할 HTML·MD는 `orca artifacts share`. 데이터 경로(`~/.paseo/share`, `paseo_share` 저장소, 스크립트 이름)는 호환을 위해 바꾸지 않음 | 작음 | P1 |
| `ps-project` | 저장소 AGENTS.md가 정본. `.paseobility/` 맥락은 요청할 때만 생성. 환경 준비는 Orca 프로젝트 설정(`orca project setups`, `orca.yaml` 환경 레시피)을 먼저 확인 | 작음 | P1 |
| `ps-design` | Codex 워커는 샌드박스 때문에 브라우저를 못 띄우므로, 화면 검사는 Orca orchestration의 조정자(controller) 쪽에서 실행하라고 명시(#74를 Orca 용어로). 결과 화면은 Orca 내장 브라우저로 보여줄 수 있음 | 작음 | P1 |
| `ps-toss` | Android 확인은 `orca-emulator-android` 사용 가능성 검토. 실제 토스 앱 폰 테스트는 기존 방식 유지 | 검토 | P2 |
| `ps` | 카탈로그에서 같은 역할의 Orca 스킬이 있으면 함께 보여주고 경계를 표시 | 작음 | P1 |
| `ps-research` | Orca 제품 질문은 `orca skills get orca-cli`와 `orca agent-context`를 1차 근거로 사용 | 작음 | P1 |
| `ps-plan`, `ps-write`, `ps-spyware-check` | 변경 없음. 제목의 "Paseo …"만 정리 | 없음 | P1 |

### 설명(description) 경계 예시

- `ps-orchestration`: "… 토너먼트, 토론, 교차 제공사 비교를 명시적으로 요청할 때만. 일반 위임과 병렬 작업은 Orca `orchestration`."
- `ps-cua`: "… Orca에서는 `orca-computer-use`가 기본이고, Cua는 메뉴·대화상자처럼 Orca가 다루지 못하는 화면이나 사용자가 고를 때."
- `ps-browser`: "… 외부 사이트, 로그인, 콘솔, 긴 자동화. Orca 창에서 로컬 화면을 보여줄 때는 Orca 브라우저."

설명이 길어지면 Codex 목록 한도(약 8,000자)를 압박하므로 경계 문장은 한 줄로 제한한다.

## 설치와 여러 컴퓨터 동기화

- **설치본 하나만 유지:** 지금은 `~/.agents/skills`와 `~/.claude/skills`에 따로 복사해서
  두 사본이 어긋날 수 있다. macOS·Linux에서는 Orca처럼 `~/.agents/skills`에 한 벌만 두고
  `~/.claude/skills`에는 링크를 만든다. Windows는 링크 권한 문제가 있어 복사를 유지한다.
- **설치 기록:** 설치할 때 버전·커밋·파일 해시를 남겨 두고, 나중에 비교해서
  로컬에서 바뀐 파일(핫패치)을 찾아낸다. 현재 `paseobility-doctor`에 비교 기능을 추가한다.
- **여러 컴퓨터:** `ps-multi`의 Orca 전송 경로로 각 컴퓨터에서 설치 스크립트를 실행하고 영수증을 모은다.
- **업데이트 확인:** Paseo 플러그인의 "업데이트" 버튼을 대신해 Orca 자동화 예시를 문서로 제공한다
  (주 1회 새 릴리스 확인 → 세 컴퓨터 동기화 제안). 실제 등록은 사용자 비공개 설정에서 한다.

## Orca 호환성 관리

버전 범위를 관리하지 않고, 의존하는 Orca 기능 목록만 관리한다.

- `config/orca-contract.json`: Paseobility가 쓰는 Orca 명령·플래그·스킬 이름(수십 개 이내).
- `scripts/orca-contract-check.mjs`: `orca agent-context --json`과 `orca skills list`를 읽어
  계약 항목이 모두 있는지 확인한다. Orca가 설치된 컴퓨터의 로컬 테스트에서 실행하고,
  Orca가 없는 GitHub CI에서는 건너뛴다(계약 파일 형식만 검사).
- 사용자 컴퓨터에서 Orca가 업데이트되면 Orca 자동화로 이 검사를 돌리는 예시를 제공한다.
- CI에서 Orca CLI만 설치해 `agent-context`를 읽을 수 있는지는 확인이 필요하다.

## 단계별 계획

| 단계 | 내용 | 릴리스 | 예상 |
|---|---|---|---|
| **P0 안전·동기화** | `ps-multi` Orca 보호 패치와 테스트 반영. 세 컴퓨터 재설치로 #72·#74 반영. 봇 설정의 없는 스킬 참조(`paseo-dispatch`, `anti-ai-writing`) 정리 | v3.0.2 | 반나절 |
| **P1 Orca 모드 문서화** | 공통 판별 문장, 스킬별 Orca 절, 설명 경계, `ps-god` 검토자 일반화, `ps-project` AGENTS.md 우선, README "Orca에서 쓰기", 계약 파일과 검사 스크립트 | v3.1.0 | 1~2일 |
| **P2 Orca 기반 재구성** | `ps-multi` Orca 전송 경로, `ps-agent-cleanup` Orca 정리, `ps-orchestration`을 Orca orchestration 위로 이전, 링크 설치와 설치 기록 비교, `ps-toss` 에뮬레이터 검토 | v3.2.0 | 3~5일 |
| **P3 선택** | Orca 플러그인(설치 버전·업데이트 패널), Orca 커뮤니티 카탈로그 또는 `orca skills share` 배포 | 수요 확인 후 | 3일 이상 |

P1까지만 해도 성공 기준 1~3의 대부분을 채운다. P2는 Paseo 전용이던 스킬 3개를 Orca에서도
쓸모 있게 만드는 단계다. P3는 UI가 생기는 것 외에 기능 이득이 적어 수요가 보일 때 한다.

P1 이후 `~/.orca/bots`에서 할 일:

- `skill-routing.md`의 충돌·중복 표를 "각 스킬의 Orca 절을 따른다"로 줄인다.
- SOUL의 Paseobility 우회 문장을 지운다.
- `skillOverrides`·Codex 비활성 목록을 다시 정한다. P2 후에는 `ps-multi`·`ps-agent-cleanup`이
  Orca에서도 유효하지만, 목록 길이 때문에 명시 호출 전용으로 두는 편이 낫다.

## 위험과 대응

| 위험 | 대응 |
|---|---|
| Orca 명령이 바뀜 | Orca 스킬 이름만 참조, 스크립트는 실행 전 계약 확인 후 실패 시 멈춤 |
| Paseo 사용자 회귀 | Paseo 경로는 코드 변경 없이 유지, 기존 Paseo 테스트·호환성 CI 유지 |
| 설명이 길어져 목록 한도 압박 | 경계는 한 줄, 명시 호출 전용 스킬은 숨김 유지 |
| Orca와 Paseo가 동시에 있는 컴퓨터 | 사용자 지정 → 현재 세션의 하네스 순으로 판별, 서로의 프로세스는 항상 보호 |
| Orca 내부 환경변수 의존 | 보조 신호로만 사용, 최종 판단은 `orca status` |

## 열어 둔 결정

1. `ps-browser`의 Orca 기본값: 위 표처럼 용도로 나누는 안을 권장한다. 모든 웹 작업을 Ego로 하려면 Orca 브라우저 부분만 빼면 된다.
2. 공개 README에 "Orca 우선"을 앞세울지: Paseo 사용자(getpaseo/plugins 목록)가 있으니
   "Orca와 Paseo 모두 지원"으로 쓰고, Orca 절을 먼저 배치하는 안을 권장한다.
3. P3 Orca 플러그인 착수 여부: 보류를 권장한다.
