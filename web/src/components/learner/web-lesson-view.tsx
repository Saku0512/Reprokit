import { useLayoutEffect, useRef, useState } from "react";
import { saveLocal } from "../../shared/storage.ts";
import { readDraft, webLessons } from "../../learner/web-lessons.ts";
import type { WebLesson, LessonDraft } from "../../learner/web-lessons.ts";
import { WebCasePractice } from "./web-cve-labs.tsx";

const sections = ["事例と予想", "修正と検証", "解説と再発防止", "確認課題"];

function goToSection(index: number) {
  const section = document.getElementById("web-section-" + index);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: "start" });
}

function Step({ step }: { step: WebLesson["spec"]["steps"][number] }) {
  return (
    <div className="case-step">
      <h3>{step.title}</h3>
      <p>{step.instruction}</p>
      <details>
        <summary>着眼点と期待する結果</summary>
        <p>{step.observation}</p>
        <p>{step.expectedResult}</p>
      </details>
    </div>
  );
}

export function WebLessonView({ lesson }: { lesson: WebLesson }) {
  const { metadata, spec, lab } = lesson;
  const { analysis, comparison } = spec;
  const next = webLessons[webLessons.indexOf(lesson) + 1];
  const [draft, setDraft] = useState(() => readDraft(lesson));
  const [saveFailed, setSaveFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const answered = Object.values(draft.answers).filter((a) => a.trim()).length;

  function change(patch: Partial<LessonDraft>) {
    const updated = { ...draft, ...patch };
    setDraft(updated);
    setSaveFailed(!saveLocal(lesson.storageKey, updated));
  }

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="notes-page case-stage">
      <div className="case-wrap">
        <div className="case-top">
          <button className="back lesson-back" data-a="home">
            ← 教材一覧へ戻る
          </button>
          <span>
            確認課題　
            <strong>
              {answered} / {spec.assessment.length}
            </strong>{" "}
            回答
          </span>
        </div>
        {saveFailed && (
          <p className="case-warning" role="alert">
            記録を保存できません。この画面を離れると変更内容が失われます。
          </p>
        )}
        <div className="case-layout">
          <nav className="case-nav" aria-label="教材の目次">
            <h2>学習の流れ</h2>
            <div>
              {sections.map((name, index) => (
                <button key={name} onClick={() => goToSection(index)}>
                  <span className="case-index mono">0{index + 1}</span>
                  {name}
                </button>
              ))}
            </div>
            <p>
              予想・観察メモ・回答はこのブラウザにのみ保存します。機密情報は入力しないでください。
            </p>
          </nav>
          <main className="case-body">
            <div className="case-tags">
              <span>{spec.case.product}</span>
              <span>{spec.durationMinutes}分</span>
              <span className="mono">{spec.evidence.cves.join(" / ")}</span>
            </div>
            <h1 tabIndex={-1} ref={heading}>
              {metadata.title}
            </h1>
            <p className="case-meta">
              対象　{spec.audience}
              <br />
              前提　{spec.prerequisites.join("、")}
            </p>
            <div className="case-cause">
              <strong>学習目標</strong>
              <ul>
                {spec.objectives.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <section className="case-sheet" id="web-section-0" tabIndex={-1}>
              <h2>{sections[0]}</h2>
              <p className="case-background">{spec.case.background}</p>
              <p className="case-meta">
                {spec.case.affectedVersions}{" "}
                記載の版は公表当時のものです。現在の推奨版は各製品の最新情報で確認してください。
              </p>
              <Step step={spec.steps[0]} />
              <label className="case-memo">
                <strong>検証前の予想</strong>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={draft.prediction}
                  onChange={(e) => change({ prediction: e.target.value })}
                  placeholder="どんな結果になると思いますか。理由も書いてみましょう。"
                />
              </label>
            </section>
            <section className="case-sheet" id="web-section-1" tabIndex={-1}>
              <div className="case-section-head">
                <h2>{sections[1]}</h2>
                <span className="pill">シミュレーション</span>
              </div>
              <p className="case-meta">
                架空の記録を使って検証します。実サービスには接続しません。
              </p>
              {spec.steps.slice(1).map((step) => (
                <Step key={step.id} step={step} />
              ))}
              <WebCasePractice lab={lab} draft={draft} onChange={change} />
              <label className="case-memo">
                <strong>観察メモ</strong>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={draft.memo}
                  onChange={(e) => change({ memo: e.target.value })}
                  placeholder="どの設定で何が変わりましたか。予想と違った点も記録しましょう。"
                />
              </label>
            </section>
            <section className="case-sheet" id="web-section-2" tabIndex={-1}>
              <h2>{sections[2]}</h2>
              <h3>原因</h3>
              <p>{analysis.cause}</p>
              <h3>影響</h3>
              <p>{analysis.impact}</p>
              <h3>修正方針</h3>
              <p>{analysis.remediation}</p>
              <div className="case-comparison">
                <div>
                  <strong>修正前</strong>
                  <p>{comparison.vulnerable}</p>
                </div>
                <div>
                  <strong>修正後</strong>
                  <p>{comparison.fixed}</p>
                </div>
              </div>
              <p>{comparison.difference}</p>
              <h3>再発防止</h3>
              <ul>
                {spec.prevention.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            <section className="case-sheet" id="web-section-3" tabIndex={-1}>
              <div className="case-section-head">
                <h2>{sections[3]}</h2>
                <span className="case-meta">
                  回答 {answered} / {spec.assessment.length}
                </span>
              </div>
              <p className="case-meta">
                観察した結果を根拠に、自分の言葉で説明しましょう。回答の送信や自動採点はありません。
              </p>
              {spec.assessment.map(({ id, question }, i) => (
                <label key={id} className="case-memo">
                  <strong>
                    問{i + 1}　{question}
                  </strong>
                  <textarea
                    rows={3}
                    maxLength={600}
                    value={draft.answers[id]}
                    onChange={(e) =>
                      change({ answers: { ...draft.answers, [id]: e.target.value } })
                    }
                  />
                </label>
              ))}
            </section>
            <footer className="case-sources">
              <strong>出典</strong>
              {spec.evidence.references.map(({ title, url }) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                  {title} ↗
                </a>
              ))}
            </footer>
            <p className="case-meta">
              教材 v{metadata.version} ·{" "}
              <a href={spec.license.url} target="_blank" rel="noopener noreferrer">
                {spec.license.name}
              </a>
              　{spec.license.attribution}
            </p>
            <div className="case-next">
              {next ? (
                <button className="btn" data-a="web-lesson" data-v={next.metadata.id}>
                  次の教材へ →
                </button>
              ) : (
                <button className="btn" data-a="home">
                  教材一覧へ戻る
                </button>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
