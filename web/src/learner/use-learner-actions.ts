import type { Dispatch, MouseEvent, MutableRefObject, SetStateAction } from "react";
import type { LabRef } from "../shared/types.ts";
import type { LearnerState } from "./lesson-data.ts";
import { phasesFor, progressFor } from "./lesson-data.ts";
import { webLessons } from "./web-lessons.ts";
import { liveLessons } from "./live-lessons.ts";
import { saveLocal } from "../shared/storage.ts";

interface UseLearnerActionsOptions {
  state: LearnerState;
  update: (patch: Partial<LearnerState>) => void;
  setMessage: Dispatch<SetStateAction<string>>;
  setMenuOpen: Dispatch<SetStateAction<boolean>>;
  menuRef: MutableRefObject<HTMLDialogElement | null>;
  pendingPhaseRef: MutableRefObject<{ phase: number; previous?: number } | null>;
  deployLab: () => Promise<void>;
  stopLab: () => Promise<void>;
  destroyLab: () => Promise<void>;
  showLogs: (service: LabRef) => Promise<void>;
  readMarker: (service: LabRef) => Promise<void>;
  observeService: (service: LabRef) => Promise<void>;
  compareMarker: (service: LabRef) => Promise<void>;
  setConsoleOpen: Dispatch<SetStateAction<boolean>>;
}

export function createLearnerActionHandler({
  state,
  update,
  setMessage,
  setMenuOpen,
  menuRef,
  pendingPhaseRef,
  deployLab,
  stopLab,
  destroyLab,
  showLogs,
  readMarker,
  observeService,
  compareMarker,
  setConsoleOpen,
}: UseLearnerActionsOptions) {
  const phases = phasesFor(state);
  const progress = progressFor(state);
  const webLesson = webLessons.find(({ metadata }) => metadata.id === state.webLessonId);

  function advance(phase: number, count: number) {
    const id = state.webLessonId ?? "fb";
    const completed = Math.max(progress, count);
    update({ p: phase, progress: { ...state.progress, [id]: completed } });
    if (webLesson && !saveLocal(webLesson.storageKey + ":steps", completed)) {
      setMessage("進捗を保存できません。この画面で学習を続けられます。");
    }
  }
  return async function action(event: MouseEvent<HTMLDivElement>) {
    const target =
      event.target instanceof Element ? event.target.closest<HTMLElement>("[data-a]") : null;
    if (!target || (target instanceof HTMLButtonElement && target.disabled)) return;
    const { a, v, i } = target.dataset;
    switch (a) {
      case "home":
        update({ view: "list", webLessonId: undefined, liveLessonId: undefined, p: -1 });
        break;
      case "live-lesson":
        if (liveLessons.some(({ metadata }) => metadata.id === v))
          update({ view: "live", liveLessonId: v, webLessonId: undefined, p: -1 });
        break;
      case "web-lesson":
        if (webLessons.some(({ metadata }) => metadata.id === v))
          update({ view: "detail", webLessonId: v, p: -1 });
        break;
      case "notes":
        menuRef.current?.close();
        setMenuOpen(false);
        update({ view: "notes" });
        break;
      case "write-note":
        update({ view: "note" });
        break;
      case "open":
        update({ view: "detail", webLessonId: undefined, p: -1 });
        break;
      case "begin":
        pendingPhaseRef.current = { phase: 0 };
        advance(0, 0);
        break;
      case "cat":
        update({ cat: v ?? "all" });
        break;
      case "go":
        if (Number(i) > progress) break;
        menuRef.current?.close();
        setMenuOpen(false);
        pendingPhaseRef.current = { phase: Number(i) };
        update({ p: Number(i) });
        break;
      case "next": {
        const phase = Number(i);
        if (!Number.isInteger(phase) || phase < 0 || phase > progress || phase >= phases.length)
          break;
        const next = Math.min(phases.length - 1, phase + 1);
        if (phase < phases.length - 1) pendingPhaseRef.current = { phase: next, previous: phase };
        else
          setMessage(
            webLesson
              ? "お疲れさまでした。学んだことをまとめましょう"
              : "お疲れさまでした。DESTROYでLabを片付けましょう",
          );
        advance(next, phase + 1);
        break;
      }
      case "prev":
        pendingPhaseRef.current = { phase: Math.max(0, Number(i) - 1) };
        update({ p: Math.max(0, Number(i) - 1) });
        break;
      case "hint":
        update({ hint: Math.min(3, state.hint + 1) });
        break;
      case "repro":
        await observeService("vulnerable");
        break;
      case "rst":
        update({ repro: false, hint: 0 });
        break;
      case "pick":
        if (Number(i) <= state.pos) update({ pick: Number(i) });
        break;
      case "back":
        update({ pos: Math.max(0, state.pos - 1), pick: Math.max(0, state.pos - 1) });
        break;
      case "fwd":
        update({ pos: Math.min(5, state.pos + 1), pick: Math.min(5, state.pos + 1) });
        break;
      case "compare":
        if (v === "vulnerable" || v === "fixed") await compareMarker(v);
        break;
      case "deploy":
        update({ modal: "deploy", ok: false });
        break;
      case "mc":
        update({ modal: null });
        break;
      case "go-deploy":
        if (state.ok) await deployLab();
        break;
      case "stop":
        await stopLab();
        break;
      case "destroy":
        update({ modal: "destroy" });
        break;
      case "go-destroy":
        await destroyLab();
        break;
      case "copy":
        try {
          await navigator.clipboard.writeText(v ?? "");
          setMessage("コピーしました");
        } catch {
          setMessage("コピーできませんでした");
        }
        break;
      case "console":
        setConsoleOpen(true);
        break;
      case "close-console":
        setConsoleOpen(false);
        break;
      case "logs":
        if (v === "vulnerable" || v === "fixed") await showLogs(v);
        break;
      case "marker":
        if (v === "vulnerable" || v === "fixed") await readMarker(v);
        break;
    }
  };
}
