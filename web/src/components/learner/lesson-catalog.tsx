import { Fragment } from "react";
import type { StateProps } from "../../learner/lesson-data.ts";
import { L, PH, webPhases, progressFor } from "../../learner/lesson-data.ts";
import { readDraft, webLessons } from "../../learner/web-lessons.ts";
import { liveLessons } from "../../learner/live-lessons.ts";

export function LessonList({ state: S }: StateProps) {
  const cats = [
    ["all", "すべて", L.length + webLessons.length + liveLessons.length],
    ["live", "対象製品Lab", liveLessons.length],
    ["web", "模擬教材", webLessons.length],
    ["コマンドインジェクション", "コマンドインジェクション", 1],
    ["パストラバーサル", "パストラバーサル", 1],
  ];
  const items = L.filter((l) => S.cat === "all" || l.cat === S.cat);
  return (
    <>
      <div className="list">
        <aside className="cats">
          <h2>{"分野"}</h2>
          {cats.map((c) => (
            <Fragment key={c[0]}>
              <button className="cat" aria-pressed={S.cat === c[0]} data-a="cat" data-v={c[0]}>
                <span>{c[1]}</span>
                <span>{c[2]}</span>
              </button>
            </Fragment>
          ))}
          <nav className="sidebar-notes" aria-label="学習の振り返り">
            <button className="cat" data-a="notes">
              {"まとめノート →"}
            </button>
          </nav>
          {"\n             "}
          <p className="note2">
            {
              "教材は、自分のPC上のLabにだけ試します。実在のサイトや他人のサーバーには使わないでください。"
            }
          </p>
        </aside>
        {"\n             "}
        <section className="cards">
          <h1>{"教材を選ぶ"}</h1>
          <p className="lead">{"脆弱性や製品の概要を見て、教材を選びます。"}</p>
          {"\n             "}
          <div className="grid">
            {(S.cat === "all" || S.cat === "live") &&
              liveLessons.map(({ metadata, spec }) => (
                <button
                  className="lcard live-lesson-card"
                  key={metadata.id}
                  data-a="live-lesson"
                  data-v={metadata.id}
                >
                  <span>
                    <small>
                      {spec.case.product} · {spec.evidence.cves.join(" / ")}
                    </small>
                    <b>{metadata.title}</b>
                    <span className="pill green">対象製品Lab</span>
                    <small>　{spec.durationMinutes}分</small>
                  </span>
                  <ProgressRing count={0} total={6} />
                </button>
              ))}
            {items.map((l) => {
              const n = l.ready ? Math.max(0, progressFor(S, l.id)) : 0;
              return (
                <Fragment key={l.id}>
                  <button className="lcard" data-a="open" data-v={l.id} disabled={!l.ready}>
                    {"\n             "}
                    <div>
                      <small className="mono">{l.cve}</small>
                      <b>{l.title}</b>
                      <div
                        style={{ margin: "8px 0 0", display: "flex", gap: "6px", flexWrap: "wrap" }}
                      >
                        <span className={"pill " + (l.src === "fork追加Lab" ? "amber" : "")}>
                          {l.src}
                        </span>
                        {l.ready ? (
                          n === PH.length ? (
                            <>
                              <span className="pill green">{"Completed"}</span>
                            </>
                          ) : (
                            ""
                          )
                        ) : (
                          <>
                            <span className="pill">{"準備中"}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {"\n             "}
                    <ProgressRing count={n} total={PH.length} />
                  </button>
                </Fragment>
              );
            })}
            {(S.cat === "all" || S.cat === "web") &&
              webLessons.map((lesson) => {
                const { metadata, spec } = lesson;
                const n = Math.max(0, progressFor(S, metadata.id));
                const answers = Object.values(readDraft(lesson).answers).filter((a) =>
                  a.trim(),
                ).length;
                return (
                  <button
                    className="lcard web-lesson-card"
                    key={metadata.id}
                    data-a="web-lesson"
                    data-v={metadata.id}
                  >
                    <span>
                      <small>{spec.case.product}</small>
                      <b>{metadata.title}</b>
                      <span className="pill">模擬演習</span>
                      <small>　{spec.durationMinutes}分</small>
                      {n === webPhases.length && <span className="pill green">Completed</span>}
                      {answers > 0 && (
                        <small>
                          　回答 {answers}/{spec.assessment.length}
                        </small>
                      )}
                    </span>
                    <ProgressRing count={n} total={webPhases.length} />
                  </button>
                );
              })}
          </div>
        </section>
      </div>
    </>
  );
}

function ProgressRing({ count, total }: { count: number; total: number }) {
  const deg = (count / total) * 360;
  return (
    <div
      className="ring"
      style={{ background: "conic-gradient(var(--teal) " + deg + "deg,var(--line) 0)" }}
    >
      <div>
        <span>
          {count}
          <em>{`/ ${total}`}</em>
        </span>
      </div>
    </div>
  );
}
