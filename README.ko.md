<div align="center">

<img src="assets/social-preview.png" alt="icatdoit" width="100%">

# icatdoit

Orca와 Paseo에서 프로젝트·브라우저·산출물·연결된 PC를 다루는 스킬 모음입니다.

[English](README.md) · **한국어**

![project: skill pack](https://img.shields.io/badge/project-skill%20pack-a78bfa?style=flat-square) ![runtimes: Orca and Paseo](https://img.shields.io/badge/runtimes-Orca%20and%20Paseo-a78bfa?style=flat-square) [![License](https://img.shields.io/badge/license-MIT-a78bfa?style=flat-square)](LICENSE)

[설치](#설치) · [스킬](#들어있는-스킬) · [검증](#검증-상태)

[![CI](https://github.com/wilgon456/Paseobility/actions/workflows/ci.yml/badge.svg)](https://github.com/wilgon456/Paseobility/actions/workflows/ci.yml)

</div>

---

만든 곳: [Tuchi](https://tuchiz.kr)

icatdoit(옛 이름 Paseobility)는 Orca와 Paseo의 에이전트가 쓰는 슬래시 스킬
모음입니다. Orca, Paseo, Codex, Claude Code가 `~/.agents/skills`(Claude Code는
`~/.claude/skills`)에서 스킬을 읽습니다. **현재 패키지: v4.0.0.** Paseo 지원은
0.19.1에서 동결했습니다.

## 설치

```bash
npx skills add wilgon456/icatdoit
```

Node.js가 필요합니다. 이 저장소의 스킬을 찾아 설치하며, 있던 링크는 백업 없이
덮어씁니다. 업데이트는 `npx skills update`로 합니다.

저장소의 설치 스크립트는 바꾸는 스킬을 백업하고,
`~/.paseobility/updates/installed.json`에 파일 해시를 기록하고, 패키지에서 빠진
스킬을 치웁니다.

```bash
git clone https://github.com/wilgon456/icatdoit.git
cd icatdoit
./scripts/paseobility-init.sh --with-claude --no-context            # 전체 스킬 + Claude Code 링크
./scripts/paseobility-init.sh --skill cat-share --with-claude --no-context   # 스킬 하나
```

```powershell
git clone https://github.com/wilgon456/icatdoit.git
cd icatdoit
.\scripts\paseobility-install.ps1 -WithClaude                       # 전체 스킬 + Claude Code 복사본
.\scripts\paseobility-install.ps1 -Skill cat-share -WithClaude       # 스킬 하나
```

업데이트는 `git pull` 뒤 같은 명령을 다시 실행합니다. 끝나면 새 에이전트 세션을
여세요. Orca나 Paseo 데몬은 재시작하지 않아도 됩니다.

에이전트에게 이 저장소 주소를 주고 스킬 설치를 맡겨도 됩니다. 에이전트는
[AGENTS.md](AGENTS.md)(Codex·Orca·Paseo)나 [CLAUDE.md](CLAUDE.md)(Claude Code)를
따릅니다.

<details>
<summary>설치 스크립트 세부 동작</summary>

- macOS·Linux에서 `--with-claude`는 스킬마다 링크를 만듭니다. 예:
  `~/.claude/skills/cat-share -> ../../.agents/skills/cat-share`. 독립 복사본이
  필요하면 `--claude-copy`를 씁니다. Windows의 `-WithClaude`는 항상 복사합니다.
- 바꾸는 스킬은 `~/.agents/skills-backups/Paseobility-<버전>-<시각>/`(Windows는
  `%USERPROFILE%\.agents\skills-backups\...`)으로 옮깁니다. `--no-backup` /
  `-NoBackup`은 백업을 건너뛰지만, 설치본을 직접 고친 경우에는 백업합니다.
- `--target-home <폴더>` / `-TargetHome <폴더>`로 다른 홈에 시험 설치할 수
  있습니다.
- 스킬을 바꾸기 전에 설치 기록과 다른 파일을 보여 줍니다. Unix에서 설치 기록을
  만들려면 JSON::PP, Digest::SHA, Encode가 있는 Perl이 필요합니다. 없으면 기록을
  건너뛰고 바꾸는 스킬을 모두 백업합니다.
- `--no-context`를 빼면 Unix 설치 스크립트가 `--root`로 준 프로젝트(기본값: 지금
  Git 저장소)에 `.paseobility` 맥락 파일도 만듭니다.

</details>

## 들어있는 스킬

주로 쓰는 스킬은 넷입니다.

### `/cat-design` — 화면 만들기와 검토

기획과 참고 자료를 화면 구성으로 옮기고, 프로젝트가 쓰는 기술로 구현하고,
프로젝트의 컴포넌트와 디자인 규칙을 재사용하며, 그려진 결과를 검토합니다. 화면
작업을 끝내기 전에 `scripts/design-check.mjs`가 휴대폰·태블릿·데스크톱 폭으로
페이지를 그려 오류 0건을 확인합니다. macOS에서는 headless Ego Lite, 그 밖에는
Chrome/Playwright Chromium을 씁니다.

```text
/cat-design 이 스크린샷을 참고해 요금제 페이지를 다시 만들고 휴대폰과 데스크톱에서 확인해줘.
```

### `/cat-browser` — 웹사이트 조작

Ego Lite TaskSpace 하나를 다시 쓰며 이동, 폼 입력, 스크린샷, 디버깅을 하고
정리까지 확인합니다. Orca에서는 로컬 개발 페이지와 미리보기를 Orca 내장
브라우저로 엽니다. Chrome은 요청할 때만, 이미 열린 창에 작업 탭 하나를 열어 쓰고
끝나면 그 탭만 닫습니다. 브라우저가 없거나 연결이 실패하면 다른 브라우저로
몰래 바꾸지 않고 알립니다.

```text
/cat-browser 대시보드에 로그인해서 지난달 보고서를 내려받고 합계를 알려줘.
```

### `/cat-research` — 1차 자료로 답하기

어떻게, 왜, 호환되는지를 고정한 커밋의 코드, git 기록, 버전이 맞는 공식 문서로
조사합니다. 근거를 단 Markdown 답 하나를 쓰고, 주장마다 관찰·문서·추론·모름으로
등급을 매깁니다.

```text
/cat-research lockfile을 바꾸면 빌드 캐시가 왜 빗나가는지 코드 근거로 알려줘.
```

### `/cat-share` — 내 컴퓨터끼리 파일 옮기기

50 MiB 이하 파일을 종류와 상관없이 내 비공개 `paseo_share` Git 저장소에 올리고
공유 ID와 미리보기·내려받기 링크를 돌려줍니다. 다른 컴퓨터나 휴대폰에서 목록을
보고, 미리 보고, 가져올 수 있습니다. 처음 쓸 때 GitHub CLI 로그인을 확인하고
비공개 저장소를 만듭니다. 같은 이름의 공개 저장소나 관계없는 저장소는 쓰지
않습니다. Forgejo 같은 다른 원격은 `setup <repo-url>`로 연결합니다. Orca에서는
보기 전용 HTML·Markdown 보고서를 Orca 계정으로 공유할 수도 있습니다.

```text
/cat-share 이 보고서를 휴대폰에서 볼 수 있게 공유해줘.
/cat-share 다른 컴퓨터에서 마지막으로 공유한 파일을 가져와줘.
```

### 그 밖의 스킬

| 스킬 | 쓰임 |
| --- | --- |
| `/cat-god` | 명시 호출 작업 모드: 계획, TODO, 검증 근거, 남은 일의 재개 지점 |
| `/cat-plan` | 명시 호출 기획: 현재 상태, 선택지, 검증 가능한 기준, 위험을 담은 Markdown 기획서 하나 |
| `/cat-write` | 명시 호출 문서 작성: 근거 추적, 한국어 초안은 고정한 `humanize-korean` 규칙으로 다듬음 |
| `/cat-project` | 저장소 브리프 또는 환경 준비(요청하면 `.paseobility` 맥락 작성) |
| `/cat-multi` | Orca나 Paseo에 등록한 내 컴퓨터들에서 상태 확인과 명령을 병렬로 실행 |
| `/cat-agent-cleanup` | 버려도 되는 에이전트와 테스트 작업 공간을 미리 보고 보관. 실행 중인 에이전트는 보호 |
| `/cat-toss` | 공식 Apps-in-Toss Harness 절차로 앱인토스 미니앱 작업 |

`cat-god`, `cat-plan`, `cat-write`는 이름을 불렀을 때만 동작합니다. 이 모음에 무엇을
넣는지, v4.0.0에서 스킬 3개를 왜 뺐는지는 [docs/scope.ko.md](docs/scope.ko.md)에
있습니다.

## Orca에서 쓰기

Orca 에이전트도 같은 `~/.agents/skills` 폴더를 읽습니다. Orca 안에서는 맞는
곳에 Orca 도구를 먼저 씁니다. `cat-browser`는 로컬 페이지를 Orca 브라우저로 열고,
`cat-god`은 독립 검토 워커를 Orca `orchestration`으로 띄우고, `cat-multi`는
컴퓨터 목록을 Orca에서 찾고, `cat-agent-cleanup`은 Orca 작업 공간과 워커를 미리
보고, `cat-toss`는 Orca의 Android·iOS 에뮬레이터를 쓸 수 있습니다. Paseo
세션이거나 Paseo를 지정하면 Paseo 경로를 씁니다.

`node scripts/orca-contract-check.mjs`는 스킬이 쓰는 Orca 명령·옵션·내장 스킬
이름을 설치된 Orca CLI와 대조합니다. `--format`은 오프라인 검사만 합니다.

## 업그레이드

**v3.x에서 v4.0.0으로.** 스킬 이름이 `ps-<이름>`에서 `cat-<이름>`으로
바뀌었습니다(`/ps-god`은 이제 `/cat-god`). 직접 써 둔 프롬프트나 설정의 옛 이름은
새 이름으로 바꾸세요. `ps`, `ps-cua`, `ps-orchestration`, `ps-spyware-check`는
뺐습니다. 설치 스크립트를 다시 실행하면 뺀 스킬의 설치본과, 설치하는 스킬의 옛
`ps-<이름>` 설치본을 백업 폴더로 옮기고, 설치 스크립트가 만든 Claude 링크를
지웁니다. 자기 이름을 적지 않은 사본은 그대로 두고 경고합니다. `--with-claude`
없이 실행하면 `~/.claude/skills`는 건드리지 않고, 남은 항목만 경고합니다.
`npx skills`로 설치했다면 `npx skills add wilgon456/icatdoit`를 다시 실행하고 옛
`ps-<이름>` 폴더를 지우세요.

**v2.x에서.** v3.0.0에서 스킬 이름이 `paseo-<이름>`에서 `ps-<이름>`으로
바뀌었습니다. 설치 스크립트를 `--migrate-skills`(PowerShell: `-MigrateSkills`)로
한 번 실행해 옛 폴더를 백업으로 옮기고, 직접 써 둔 프롬프트나 설정의 스킬 이름도
바꾸세요(`/paseo-god`은 이제 `/cat-god`).

## 요구사항

- Orca나 Paseo, 또는 `~/.agents/skills`나 `~/.claude/skills`를 읽는 에이전트
- 설치 스크립트용 Git과 Bash(macOS·Linux) 또는 PowerShell(Windows)
- `cat-design` 검사: Node.js 20+와 Chromium 계열 브라우저
- `cat-share`: Node.js와 Git. GitHub 자동 준비에는 로그인한 GitHub CLI(`gh`)
- `cat-multi`: Orca나 비공개 Paseo 등록부에 등록한 컴퓨터
- Doctor: Python 3

## 검증 상태

Doctor는 스킬 원본과 설치본의 무결성, 설치 기록, Paseo CLI 상태를 보여 줍니다.
아무것도 바꾸지 않으며, `--json`에는 허용한 항목만 담깁니다. 종료 코드 0은 보고서를
만들었다는 뜻이지 모두 준비됐다는 뜻이 아닙니다.

```bash
./scripts/paseobility-doctor.sh --root /path/to/project
python3 scripts/paseobility-doctor.py --target-home /tmp/trial-home --json --file-details
python3 -m unittest discover -s tests -p "test_*.py"
```

```powershell
.\scripts\paseobility-doctor.ps1 -Root .
pwsh -NoProfile -File tests/test_install.ps1
```

CI는 macOS와 Windows에서 오프라인 테스트를 돌립니다. 플랫폼별 검증 기록, 예전
호환성 보고서, v3의 스킬별 설명은 [v3.2.2 README](docs/readme-v3.ko.md)에,
릴리스 설명은 [릴리스 이력](docs/release-history.ko.md)에 있습니다.

## Paseo 플러그인

[`plugin/`](plugin/)은 Paseo 대화 입력창 위의 스킬 선택기와 업데이트가 있는 버전
화면을 더합니다. `paseo plugin add git:wilgon456/Paseobility:plugin`으로
설치합니다. Paseo 지원은 0.19.1에서 동결했습니다.
[매니페스트](plugin/paseo-plugin.json)는 그때까지 검증한 버전만 허용하고, 새
Paseo 버전은 확인하지 않습니다. [플러그인 개요](plugin/OVERVIEW.md)를 참고하세요.

## 문서

- [범위](docs/scope.ko.md): 이 모음에 넣는 기준과 뺀 스킬
- [v3.2.2 README](docs/readme-v3.ko.md): 검증 기록, 스킬별 설명, 과거 릴리스 설명
- [릴리스 이력](docs/release-history.ko.md)
- [Paseo 호환 자동 검사](docs/paseo-release-automation.md)(동결)
- 상주형 Paseo 봇은 별도 프로젝트입니다. [분리 안내](docs/paseo-bot.md)

## 라이선스

[MIT License](LICENSE).

- `cat-design`은 제3자 가이드와 데이터를 [디자인 출처](skills/cat-design/vendor/SOURCES.md)에
  적은 라이선스로 포함합니다.
- `cat-write`는 `humanize-korean` 참고 문서 두 개를 원 저장소의
  [MIT 라이선스](skills/cat-write/vendor/humanize-korean/LICENSE)로 포함합니다
  ([출처](skills/cat-write/vendor/humanize-korean/SOURCES.md)).
