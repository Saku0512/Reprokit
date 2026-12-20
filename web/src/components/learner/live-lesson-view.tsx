import { useEffect, useLayoutEffect, useState } from "react";
import type { LearnerLesson, LabSession } from "../../shared/types.ts";
import { ApiError, canStart, endpointURL, stateLabels, StudyApi } from "../../shared/study-api.ts";
import { localRecord, saveLocal } from "../../shared/storage.ts";

const api = new StudyApi(
  document.querySelector<HTMLMetaElement>('meta[name="reprokit-session"]')?.content ?? "",
);

export function LiveLessonView({ lesson }: { lesson: LearnerLesson }) {
  const key = "live:" + lesson.metadata.id;
  const [progress, setProgress] = useState(() => {
    const saved = localRecord<number>(key + ":progress", -1);
    return Number.isInteger(saved) && saved >= -1 && saved < 6 ? saved : -1;
  });
  const [phase, setPhase] = useState(() => {
    const saved = localRecord<number>(key + ":phase", -1);
    const shown = localRecord<number>(key + ":progress", -1);
    return Number.isInteger(saved) && saved >= -1 && saved <= shown && saved < 6 ? saved : -1;
  });
  const [notes, setNotes] = useState<string[]>(() => {
    const saved = localRecord<unknown>(key + ":notes", []);
    return Array.isArray(saved)
      ? lesson.spec.steps.map((_, i) =>
          typeof saved[i] === "string" ? saved[i].slice(0, 600) : "",
        )
      : lesson.spec.steps.map(() => "");
  });
  const [session, setSession] = useState<LabSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const sessionKey = key + ":session";
  const [rememberedID, setRememberedID] = useState<string | null>(() => {
    const saved = localRecord<unknown>(sessionKey, null);
    return typeof saved === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(saved)
      ? saved
      : null;
  });

  useEffect(() => {
    if (!rememberedID) return;
    let active = true;
    api
      .status(rememberedID)
      .then((value) => {
        if (!active) return;
        if (value.labId !== lesson.spec.labs[0].labId) {
          setFailure("保存されたLabの対応が一致しません。");
          return;
        }
        setSession(value.state === "deleted" ? null : value);
        if (value.state === "deleted") {
          setRememberedID(null);
          saveLocal(sessionKey, null);
        }
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 404) {
          setRememberedID(null);
          saveLocal(sessionKey, null);
        } else setFailure("保存されたLabの状態を確認できません。Runnerの接続を確認してください。");
      });
    return () => {
      active = false;
    };
  }, [lesson, sessionKey]);

  useLayoutEffect(() => {
    if (phase < 0) return;
    document.getElementById("live-step-" + phase)?.scrollIntoView({ block: "start" });
  }, [phase]);

  async function perform(action: "prepare" | "start" | "refresh" | "stop" | "delete") {
    if (busy) return;
    setBusy(true);
    setFailure("");
    try {
      let value: LabSession;
      if (action === "prepare")
        value = await api.prepare(lesson.metadata.version, "vulnerable", lesson.metadata.id);
      else {
        if (action === "start") {
          if (!session) throw new Error("Labを準備してください。");
          if (!confirmed || !canStart(session)) throw new Error("起動の確認と安全検査が必要です。");
          value = await api.start(session.labSessionId);
        } else {
          const id = session?.labSessionId ?? rememberedID;
          if (!id) throw new Error("Labを準備してください。");
          if (action === "refresh") value = await api.status(id);
          else if (action === "stop") value = await api.stop(id);
          else value = await api.delete(id, "delete");
        }
      }
      if (value.labId !== lesson.spec.labs[0].labId) throw new Error("Labの対応が一致しません。");
      setSession(value.state === "deleted" ? null : value);
      setRememberedID(value.state === "deleted" ? null : value.labSessionId);
      saveLocal(sessionKey, value.state === "deleted" ? null : value.labSessionId);
      setConfirmed(false);
    } catch (error) {
      if (error instanceof ApiError && error.session?.labId === lesson.spec.labs[0].labId) {
        setSession(error.session);
        setRememberedID(error.session.labSessionId);
        saveLocal(sessionKey, error.session.labSessionId);
      }
      setFailure(error instanceof Error ? error.message : "Runnerへの接続を確認してください。");
    } finally {
      setBusy(false);
    }
  }

  function move(next: number) {
    setPhase(next);
    saveLocal(key + ":phase", next);
    if (next > progress) {
      setProgress(next);
      saveLocal(key + ":progress", next);
    }
  }

  const endpoint = session?.endpoints.map(endpointURL).find((url) => url !== null);
  return (
    <div className="detail" style={{ overflow: "auto" }}>
      <div className="lesson-layout live-lesson-layout">
        <button className="back lesson-back" data-a="home">
          ← 教材一覧へ戻る
        </button>
        <nav className="lesson-outline live-outline" aria-label="学習の流れ">
          <p className="outline-title">学習の流れ</p>
          <ol>
            {lesson.spec.steps.map((item, i) => (
              <li key={item.id}>
                <button
                  className={"outline-step" + (phase === i ? " at" : "")}
                  onClick={() => move(i)}
                  disabled={i > progress}
                  aria-current={phase === i ? "step" : undefined}
                >
                  <span className="step-number">{i + 1}</span>
                  <span>
                    <b>{item.title}</b>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div className="in">
          <h1 className="t">{lesson.metadata.title}</h1>
          <div className="facts">
            <div>
              <span>CVE</span>
              {lesson.spec.evidence.cves.join(" / ")}
            </div>
            <div>
              <span>製品</span>
              {lesson.spec.case.product} {lesson.spec.case.affectedVersions}
            </div>
          </div>
          <div className="pro">
            <h2>対象製品の旧版Lab</h2>
          </div>
          <p>{lesson.spec.case.background}</p>
          <div className="tm">
            <div className="r1">
              <b>演習環境</b>
              <div className="act">
                <button
                  className="btn primary"
                  disabled={busy || !!rememberedID}
                  onClick={() => perform("prepare")}
                >
                  Prepare
                </button>
                <button
                  className="btn primary"
                  disabled={busy || !!failure || !canStart(session) || !confirmed}
                  onClick={() => perform("start")}
                >
                  起動
                </button>
                <button
                  className="btn"
                  disabled={busy || !rememberedID}
                  onClick={() => perform("refresh")}
                >
                  状態を再取得
                </button>
                <button
                  className="btn danger"
                  disabled={busy || session?.state !== "running"}
                  onClick={() => perform("stop")}
                >
                  停止
                </button>
                <button
                  className="btn danger"
                  disabled={busy || !rememberedID}
                  onClick={() => perform("delete")}
                >
                  削除
                </button>
              </div>
            </div>
            <div className="r2">
              <span>
                状態:{" "}
                {busy
                  ? "処理中"
                  : failure
                    ? "状態未確認"
                    : session
                      ? stateLabels[session.state]
                      : "未準備"}
              </span>
              {session?.failure && <span> {session.failure.message}</span>}
              {endpoint &&
                !failure &&
                !busy &&
                session?.state === "running" &&
                session.safetyChecked &&
                !session.externalExposure && (
                  <a className="btn sm" href={endpoint} target="_blank" rel="noopener noreferrer">
                    対象製品を開く ↗
                  </a>
                )}
            </div>
            {canStart(session) && (
              <label className="case-memo">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />
                ローカルの対象製品を起動することを確認しました
              </label>
            )}
            {failure && (
              <p className="lab-failure" role="alert">
                {failure}
              </p>
            )}
          </div>
          {progress < 0 && (
            <div className="act">
              <button className="btn primary" onClick={() => move(0)}>
                学習を開始する ↓
              </button>
            </div>
          )}
          {lesson.spec.steps.slice(0, progress + 1).map((step, index) => (
            <section
              className="stage"
              id={"live-step-" + index}
              key={step.id}
              aria-labelledby={"live-step-title-" + index}
            >
              <p className="outline-progress">
                {index + 1} / {lesson.spec.steps.length}
              </p>
              <h2 id={"live-step-title-" + index}>{step.title}</h2>
              <p>{step.instruction}</p>
              <details>
                <summary>着眼点と期待する結果</summary>
                <p>{step.observation}</p>
                <p>{step.expectedResult}</p>
              </details>
              {index === 3 && <p>{lesson.spec.analysis.cause}</p>}
              {index === 4 && <p>{lesson.spec.analysis.remediation}</p>}
              {index === 5 && <p>{lesson.spec.comparison.difference}</p>}
              <label className="case-memo">
                <strong>観察と判断のメモ</strong>
                <textarea
                  rows={4}
                  maxLength={600}
                  value={notes[index]}
                  onChange={(event) => {
                    const next = [...notes];
                    next[index] = event.target.value;
                    setNotes(next);
                    saveLocal(key + ":notes", next);
                  }}
                />
              </label>
              <div className="act">
                <button className="btn" disabled={index === 0} onClick={() => move(index - 1)}>
                  一つ戻る
                </button>
                <button
                  className="btn primary"
                  disabled={index === lesson.spec.steps.length - 1}
                  onClick={() => move(index + 1)}
                >
                  次へ
                </button>
              </div>
            </section>
          ))}
          <details className="case-evidence">
            <summary>出典とライセンス</summary>
            <ul>
              {lesson.spec.evidence.references.map((reference) => (
                <li key={reference.url}>
                  <a href={reference.url} target="_blank" rel="noopener noreferrer">
                    {reference.title}
                  </a>
                </li>
              ))}
            </ul>
            <p>{lesson.spec.license.attribution}</p>
          </details>
        </div>
      </div>
    </div>
  );
}
