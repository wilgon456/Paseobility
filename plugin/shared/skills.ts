import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const SKILLS = [
  {
    id: "cat-design",
    summary:
      "Build and review interfaces, then verify them with screenshots and measured checks.",
  },
  {
    id: "cat-god",
    summary:
      "Explicit /cat-god mode: carry a bounded task to verified completion.",
  },
  {
    id: "cat-plan",
    summary: "Explicit /cat-plan requests: ground a plan in evidence and testable criteria.",
  },
  {
    id: "cat-share",
    summary: "Share files through a private Git repository with preview links.",
  },
  {
    id: "cat-research",
    summary:
      "Answer how, why and compatibility questions from primary sources with a cited report.",
  },
  {
    id: "cat-write",
    summary: "Explicit /cat-write requests: draft documents and verify sources and reader clarity.",
  },
] as const;

export const skillStatusRpc = defineRpc({
  name: "skills.status",
  input: z.object({}),
  output: z.object({
    platform: z.string(),
    tools: z.array(
      z.object({ id: z.string(), label: z.string(), detected: z.boolean() }),
    ),
    skills: z.array(
      z.object({ id: z.string(), paseo: z.boolean(), claude: z.boolean() }),
    ),
  }),
});
