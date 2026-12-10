export const WORKFLOWS = [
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
