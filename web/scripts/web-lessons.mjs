import { readFile } from "node:fs/promises";

// レビュー用の自動取得データを配信しない。組み込む教材と順序を明示する。
const names = [
  "struts-rollout",
  "log4j-packaging",
  "moveit-recovery",
  "http2-termination",
  "nextjs-authorization",
];

export async function learnerLessons() {
  return Promise.all(
    names.map(async (name) => {
      const file = new URL("../../lessons/web-cases/" + name + ".json", import.meta.url);
      const { apiVersion, kind, metadata, spec } = JSON.parse(await readFile(file, "utf8"));
      if (
        metadata.id !== "web/" + name ||
        spec.labs.length !== 2 ||
        spec.labs.some((lab) => lab.labId !== "browser/" + name)
      ) {
        throw new Error("教材とブラウザ演習の対応が不正です " + name);
      }
      // GoのLearnerLessonと同じ項目だけをビルドに渡す。講師用原稿を直接importしない。
      return {
        apiVersion,
        kind,
        metadata,
        spec: {
          audience: spec.audience,
          prerequisites: spec.prerequisites,
          durationMinutes: spec.durationMinutes,
          objectives: spec.objectives,
          case: spec.case,
          evidence: spec.evidence,
          license: spec.license,
          labs: spec.labs,
          steps: spec.steps.map(
            ({ id, title, labRef, instruction, expectedResult, observation, hints }) => ({
              id,
              title,
              labRef,
              instruction,
              expectedResult,
              observation,
              hintCount: hints.length,
            }),
          ),
          analysis: spec.analysis,
          comparison: spec.comparison,
          prevention: spec.prevention,
          assessment: spec.assessment.map(({ id, question }) => ({ id, question })),
        },
      };
    }),
  );
}
