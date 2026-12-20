import { useRef, useState } from "react";
import { usePractice } from "../../learner/use-practice.ts";
import type { PracticeConnection, PracticeStep } from "../../learner/use-practice.ts";
import { baseline } from "../../learner/web-cve-labs.ts";
import { webLessons } from "../../learner/web-lessons.ts";
import type { Attempt, WebLesson } from "../../learner/web-lessons.ts";
import { WebCasePractice } from "./web-cve-labs.tsx";

const steps = { observe: "Step 2 観察", verify: "Step 6 修正比較" } as const;

function Retry({ connection }: { connection: PracticeConnection }) {
  return (
    <div className="practice-retry" role="alert">
      <p className="lab-failure">{connection.failure}</p>
      <button className="btn sm" onClick={() => void connection.send()}>
        状態を再取得
      </button>
    </div>
  );
}

export function PracticeEnvironment({ connection }: { connection: PracticeConnection }) {
  const { session, busy, failure, send } = connection;
  const dialog = useRef<HTMLDialogElement>(null);
  const [action, setAction] = useState<"start" | "destroy">("start");
  const [confirmed, setConfirmed] = useState(false);
  function ask(next: "start" | "destroy") {
    setConfirmed(false);
    setAction(next);
    dialog.current?.showModal();
  }
  const running = session?.state === "running";
  const docker = session?.mode === "docker";
  async function confirm() {
    dialog.current?.close();
    const result = await send(action);
    if (action === "start" && result) await send();
  }
  return (
    <div className="tm practice-environment">
      <div className="r1">
        <b>演習環境{session && (docker ? "　Docker" : "　プレビュー")}</b>
        {session && (
          <div className="act">
            {running ? (
              <button className="btn danger" disabled={busy} onClick={() => void send("stop")}>
                ■ STOP
              </button>
            ) : (
              <button className="btn primary" disabled={busy} onClick={() => ask("start")}>
                ▶ DEPLOY
              </button>
            )}
            {session.state !== "ready" && (
              <button className="btn danger" disabled={busy} onClick={() => ask("destroy")}>
                🗑 DESTROY
              </button>
            )}
          </div>
        )}
      </div>
      <div className="r2">
        <span
          aria-live="polite"
          className={"st " + (running ? "run" : session?.state === "stopped" ? "stp" : "")}
        >
          {busy
            ? "処理中…"
            : failure
              ? "接続エラー"
              : (session?.state.toUpperCase() ?? "接続確認中…")}
        </span>
        {failure && <Retry connection={connection} />}
        {running && docker && (
          <span>
            教材の配信元　<code>127.0.0.1:{session.port}</code>
          </span>
        )}
        {session && !running && (
          <span>
            {session.state === "ready"
              ? docker
                ? "DEPLOYで、このPCのDockerに教材専用のWebサーバーを起動します。"
                : "Web単体のプレビューです。Dockerを使うには統合版のReprokitを起動してください。"
              : "演習環境を停止しました。DEPLOYで再開できます。"}
          </span>
        )}
        {running &&
          (["observe", "verify"] as const).map((step) => (
            <span key={step}>
              {steps[step]}{" "}
              <a
                className="btn sm"
                target="_blank"
                rel="noopener noreferrer"
                href={"/practice-view#" + session.labId + "/" + step + "/" + session.generation}
              >
                別タブで開く ↗
              </a>
            </span>
          ))}
        {session?.expiresAt && (
          <span>有効期限　{new Date(session.expiresAt).toLocaleTimeString("ja-JP")}</span>
        )}
      </div>
      {session && (
        <p className="case-meta">
          {docker
            ? "教材用の配備記録をコンテナから取得します。対象製品の実機は使いません。"
            : "プレビューでは架空の配備記録をローカルのWebサーバーで計算します。"}
          送信するのは選択した設定だけです。機密情報は入力しないでください。
        </p>
      )}
      <dialog className="dlg" aria-labelledby="practice-title" ref={dialog}>
        <h3 id="practice-title">
          {action === "start" ? "演習環境を起動しますか？" : "演習環境を削除しますか？"}
        </h3>
        {action === "start" ? (
          <>
            <p>
              {docker
                ? "教材の記録を配信するApache HTTP Serverと、このPCからのみ接続できるプロキシをDockerで起動します。初回はイメージの取得に時間がかかることがあります。"
                : "このPCのWebサーバーで、架空の配備記録を使う演習を開始します。Dockerは起動しません。"}
              演習環境と検証結果は最初の起動から最大60分間保持します。
            </p>
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />{" "}
              {docker ? "このPCで演習用コンテナを起動します" : "このPC内の演習環境を使います"}
            </label>
          </>
        ) : (
          <p>
            {docker
              ? "この教材のコンテナと検証結果を削除します。"
              : "この教材のサーバー上の設定と検証結果を削除します。"}
            ブラウザに保存した観察メモ、回答、進捗は残ります。
          </p>
        )}
        <div className="act">
          <button className="btn" onClick={() => dialog.current?.close()}>
            やめる
          </button>
          <button
            className={action === "start" ? "btn primary" : "btn danger"}
            disabled={busy || (action === "start" && !confirmed)}
            onClick={confirm}
          >
            {action === "start" ? "起動する" : "削除する"}
          </button>
        </div>
      </dialog>
    </div>
  );
}

function PracticeTab({
  lesson,
  step,
  generation,
}: {
  lesson: WebLesson;
  step: PracticeStep;
  generation: string;
}) {
  const connection = usePractice(lesson);
  const { session, failure } = connection;
  const [draft, setDraft] = useState<Attempt | null>(null);
  const previous = session?.[step];
  const instructions =
    step === "observe" ? lesson.spec.steps.slice(1, 3) : lesson.spec.steps.slice(3);
  return (
    <main className="notes-page">
      <div className="notes-inner">
        <p className="phase-kicker">
          {lesson.spec.case.product}　/　{steps[step]}
        </p>
        <h1>{lesson.metadata.title}</h1>
        {failure ? (
          <Retry connection={connection} />
        ) : !session ? (
          <p>接続を確認しています…</p>
        ) : session.state !== "running" || session.generation !== generation ? (
          <p role="status">
            この演習環境には接続できません。教材の「演習環境」から開き直してください。
          </p>
        ) : (
          <div className="card">
            <h3>{session.mode === "docker" ? "Docker 演習環境" : "ローカル演習環境"}</h3>
            <ol className="step">
              {instructions.map((item) => (
                <li key={item.id}>{item.instruction}</li>
              ))}
            </ol>
            <WebCasePractice
              lab={lesson.lab}
              observe={step === "observe"}
              connection={connection}
              draft={
                draft ?? { settings: previous?.settings ?? baseline, verified: Boolean(previous) }
              }
              onChange={setDraft}
              separateTab
            />
            <p className="note">
              検証後は教材のタブに戻り、「演習結果を取り込む」を押してください。このタブを閉じても環境は停止しません。
            </p>
          </div>
        )}
      </div>
    </main>
  );
}

export function PracticePage() {
  const [prefix, name, step, generation, ...rest] = window.location.hash.slice(1).split("/");
  const lesson = webLessons.find((item) => item.lab.labId === prefix + "/" + name);
  if (!lesson || (step !== "observe" && step !== "verify") || !generation || rest.length)
    return <p>演習環境が指定されていません。</p>;
  return <PracticeTab lesson={lesson} step={step} generation={generation} />;
}
