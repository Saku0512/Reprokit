import type { StateProps } from "../../learner/lesson-data.ts";
import { phasesFor, progressFor } from "../../learner/lesson-data.ts";

type LessonOutlineProps = StateProps & { id?: string };

export function LessonOutline({ state: S, id = "lesson-outline" }: LessonOutlineProps) {
  const phases = phasesFor(S);
  const progress = progressFor(S);
  return (
    <nav id={id} className="lesson-outline" aria-label="学習の流れ">
      <p className="outline-title">学習の流れ</p>
      <p className="outline-progress">
        {Math.max(0, progress)} / {phases.length} ステップ完了
      </p>
      <ol>
        {phases.map((phase, i) => (
          <li key={phase[0]}>
            <button
              className={`outline-step ${i < progress ? "done" : ""}`}
              data-a="go"
              data-i={i}
              disabled={i > progress}
              aria-current={i === S.p ? "step" : undefined}
              aria-controls={i <= progress ? `phase-${i}` : undefined}
            >
              <span className="step-number" aria-hidden="true">
                {i < progress ? "✓" : i + 1}
              </span>
              <span>
                <b>{phase[0]}</b>
                <small>{phase[1]}</small>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <button className="btn" data-a="notes">
        {"まとめノートを見る"}
      </button>
    </nav>
  );
}
