export const WORKFLOWS = [
  {
    id: "cat-browser",
    icon: "Globe",
    glyph: "B",
    en: { title: "Browser tasks", hint: "Check sites, fill forms, verify pages" },
    title: "브라우저 작업",
    hint: "사이트 확인, 폼 입력, 화면 검증",
    placeholder: "예: https://example.com에서 요금제를 비교해줘…",
  },
  {
    id: "cat-project",
    icon: "FolderSearch",
    glyph: "P",
    en: { title: "Understand a project", hint: "Structure, setup, run steps" },
    title: "프로젝트 파악",
    hint: "구조, 실행 방법, 개발 환경",
    placeholder: "예: 현재 프로젝트 구조와 실행 방법을 정리해줘…",
  },
  {
    id: "cat-design",
    icon: "Palette",
    glyph: "D",
    en: { title: "Build and review UI", hint: "Implement and verify layouts" },
    title: "UI 제작·검수",
    hint: "화면 구현과 크기별 디자인 검증",
    placeholder: "예: 설정 화면을 모바일에서도 편하게 바꿔줘…",
  },
  {
    id: "cat-plan",
    icon: "Target",
    glyph: "P",
    en: { title: "Write a plan", hint: "Explicit request: evidence and testable phases" },
    title: "계획서 작성",
    hint: "명시 요청으로 근거와 검증 가능한 단계 정리",
    placeholder: "예: /cat-plan 서비스 개선 계획서를 써줘…",
  },
  {
    id: "cat-write",
    icon: "FolderSearch",
    glyph: "W",
    en: { title: "Draft and revise documents", hint: "Explicit request: sources and reader checks" },
    title: "문서 작성·다듬기",
    hint: "명시 요청으로 출처와 독자 기준 점검",
    placeholder: "예: /cat-write 이 자료로 고객 안내문을 써줘…",
  },
  {
    id: "cat-share",
    icon: "Share2",
    glyph: "S",
    en: { title: "Share files", hint: "Share through your private repository" },
    title: "파일 공유",
    hint: "내 비공개 저장소로 파일 공유",
    placeholder: "예: /경로/보고서.pdf를 공유해줘…",
  },
  {
    id: "cat-research",
    icon: "FolderSearch",
    glyph: "R",
    en: { title: "Research with sources", hint: "Answers with citations" },
    title: "근거 있는 조사",
    hint: "코드·이력·공식 문서로 답하기",
    placeholder: "예: 이 기능이 Paseo 0.13에서 어떻게 동작하는지 조사해줘…",
  },
  {
    id: "cat-toss",
    icon: "Smartphone",
    glyph: "T",
    en: { title: "Toss mini app", hint: "Plan, build and test on device" },
    title: "Toss 미니앱",
    hint: "기획부터 개발·기기 테스트까지",
    placeholder: "예: 만들고 싶은 미니앱의 기획을 도와줘…",
  },
  {
    id: "cat-multi",
    icon: "MonitorSmartphone",
    glyph: "M",
    en: { title: "Several computers", hint: "Work across chosen PCs" },
    title: "여러 PC 관리",
    hint: "지정한 컴퓨터의 상태와 작업",
    placeholder: "예: 맥미니와 윈도우 PC의 상태를 확인해줘…",
  },
  {
    id: "cat-agent-cleanup",
    icon: "Archive",
    glyph: "A",
    en: { title: "Clean up agents", hint: "Preview and archive candidates" },
    title: "에이전트 정리",
    hint: "정리 후보 확인과 선택적 보관",
    placeholder: "예: 완료된 테스트 에이전트의 정리 후보를 보여줘…",
  },
  {
    id: "cat-god",
    icon: "Target",
    glyph: "G",
    en: { title: "Run to completion", hint: "Clear scope and done criteria" },
    title: "완료까지 실행",
    hint: "명확한 범위와 완료 조건으로 작업",
    placeholder: "목표, 작업 범위, 완료 조건을 적어주세요…",
  },
] as const;

// Pure draft operation: never trim or replace existing user text.
export function appendSkill(draft: string, skill: string): string {
  if (!WORKFLOWS.some((item) => item.id === skill))
    throw new Error("알 수 없는 스킬입니다.");
  if (new RegExp(`(^|\\s)/${skill}(?=\\s|$)`).test(draft)) return draft;
  return draft + (draft && !draft.endsWith("\n") ? "\n" : "") + `/${skill} `;
}
