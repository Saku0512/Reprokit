import { webPhases } from "./lesson-data.ts";
import type { LearnerLesson } from "../shared/types.ts";
import { localRecord } from "../shared/storage.ts";
import { baseline, ruleExample, isValidSettings, webCveLabs } from "./web-cve-labs.ts";
import type { Settings } from "./web-cve-labs.ts";

declare const __REPROKIT_WEB_LESSONS__: LearnerLesson[];

export const webLessons = __REPROKIT_WEB_LESSONS__.map(({ metadata, spec }) => {
  const lab = webCveLabs.find((lab) => lab.labId === spec.labs[0].labId);
  if (!lab) throw new Error("対応するブラウザ演習がありません " + metadata.id);
  return { metadata, spec, lab, storageKey: "web-lessons:" + metadata.id + "@" + metadata.version };
});

export type WebLesson = (typeof webLessons)[number];
export interface Attempt {
  settings: Settings;
  verified: boolean;
}
export interface LessonDraft extends Attempt {
  observation: Attempt;
  code: string;
  memo: string;
  prediction: string;
  answers: Record<string, string>;
}

const clean = (value: unknown) => (typeof value === "string" ? value.slice(0, 600) : "");

export function readDraft({ spec, storageKey, lab }: WebLesson): LessonDraft {
  // 教材化前の演習で保存した設定と観察メモも引き継ぐ。
  const old = localRecord<{ attempts?: Record<string, Partial<LessonDraft>> }>(
    "web-cve-labs:v1",
    {},
  ).attempts?.[spec.evidence.cves[0]];
  const saved = localRecord<Partial<LessonDraft>>(storageKey, old ?? {});
  const settings = saved.settings;
  const valid = isValidSettings(lab, settings);
  return {
    settings: valid ? settings : baseline,
    verified: valid && saved.verified === true,
    observation: isValidSettings(lab, saved.observation?.settings)
      ? { settings: saved.observation.settings, verified: saved.observation.verified === true }
      : { settings: baseline, verified: false },
    code: typeof saved.code === "string" ? clean(saved.code) : ruleExample(lab, false),
    memo: clean(saved.memo),
    prediction: clean(saved.prediction),
    answers: Object.fromEntries(spec.assessment.map(({ id }) => [id, clean(saved.answers?.[id])])),
  };
}

export function readWebProgress() {
  return Object.fromEntries(
    webLessons.map(({ metadata, storageKey }) => {
      const n = localRecord<number>(storageKey + ":steps", -1);
      return [metadata.id, Number.isInteger(n) && n >= 0 && n <= webPhases.length ? n : -1];
    }),
  );
}
