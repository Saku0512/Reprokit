import type { ReactNode } from "react";
import type { LearnerState } from "../../learner/lesson-data.ts";
import { phasesFor, progressFor } from "../../learner/lesson-data.ts";

interface LessonPhaseListProps {
  state: LearnerState;
  leads: string[];
  renderPhase: (index: number) => ReactNode;
  afterComplete?: ReactNode;
}

export function LessonPhaseList({
  state,
  leads,
  renderPhase,
  afterComplete,
}: LessonPhaseListProps) {
  const phases = phasesFor(state);
  const progress = progressFor(state);
  const finished = progress === phases.length;
  return (
    <>
      <div className="nav overview-actions">
        <button className="btn primary" data-a="begin">
          {progress < 0 ? "学習を開始する ↓" : "Step 1を読み返す ↓"}
        </button>
      </div>
      <div className="lesson-sections">
        {phases.slice(0, progress + 1).map((phase, index) => (
          <section
            key={phase[0]}
            id={`phase-${index}`}
            data-phase={index}
            className="lesson-phase"
            aria-labelledby={`phase-title-${index}`}
          >
            <p className="phase-kicker">
              STEP {String(index + 1).padStart(2, "0")} / {phases.length}
            </p>
            <h2 className="ph" id={`phase-title-${index}`} tabIndex={-1}>
              {phase[0]}
            </h2>
            <p className="lead2">{leads[index]}</p>
            <div className="phase-body">{renderPhase(index)}</div>
            <div className="nav">
              <button className="btn" data-a="prev" data-i={index} disabled={index === 0}>
                前の内容へ
              </button>
              <button
                className="btn primary"
                data-a="next"
                data-i={index}
                disabled={index === phases.length - 1 && finished}
              >
                {index === phases.length - 1
                  ? finished
                    ? "学習を完了しました"
                    : "完了する"
                  : `次へ：${phases[index + 1][0]} ↓`}
              </button>
            </div>
            {index === phases.length - 1 && finished && (
              <div className="note-invitation card">
                <h3>{"学んだことを、自分の言葉に"}</h3>
                <p>
                  {
                    "影響・原因・修正・再発防止の4問に答えて、後から振り返れるカードを作りましょう。"
                  }
                </p>
                <button className="btn primary" data-a="write-note">
                  {"学習のまとめを書く →"}
                </button>
                {!state.webLessonId && (
                  <p className="notes-storage">
                    {"Labが起動中の場合は、上のDESTROYから片付けてください。"}
                  </p>
                )}
                {afterComplete}
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
