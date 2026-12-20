import { useLayoutEffect, useRef, useState } from "react";
import { saveLocal } from "../../shared/storage.ts";
import { readDraft, webLessons } from "../../learner/web-lessons.ts";
import { baseline, ruleExample, checkRule } from "../../learner/web-cve-labs.ts";
import type { LearnerState } from "../../learner/lesson-data.ts";
import type { WebLesson, LessonDraft } from "../../learner/web-lessons.ts";
import { PracticeEnvironment } from "./practice-environment.tsx";
import { usePractice } from "../../learner/use-practice.ts";
import { WebCasePractice } from "./web-cve-labs.tsx";
import { LessonPhaseList } from "./lesson-phase-list.tsx";

const leads = [
  "依頼内容を読み、現時点で分かることと、追加で確認したいことを分けましょう。",
  "ガイドの順に設定を変え、どこに問題が残るかを記録しましょう。",
  "製品側の原因を確認し、チームの判断から抜けていた条件を探します。",
  "演習の業務ルールを満たすように、判定式を編集します。",
  "公表当時の製品の修正方針と、チームで確認すべき条件を照らし合わせます。",
  "同じ事例で変更後の挙動を検証し、修正前と比べましょう。",
];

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

function DecisionReview({
  lesson,
  observation,
}: {
  lesson: WebLesson;
  observation: LessonDraft["observation"];
}) {
  const [position, setPosition] = useState(0);
  const { lab, spec } = lesson;
  const rows = lab.simulate(observation.verified ? observation.settings : baseline);
  const points = [
    {
      title: "観察した記録",
      caption: observation.verified
        ? "Step 2で最後に検証した記録"
        : "Step 2は未検証のため初期値を表示しています。",
      body: (
        <div className="log">
          {rows.map(({ label, value }) => (
            <div key={label}>
              <span className="t">{label}</span>　{value}
            </div>
          ))}
        </div>
      ),
    },
    {
      title: "製品側の原因",
      caption: "どの処理に問題があったか",
      body: <p>{spec.analysis.cause}</p>,
    },
    { title: "業務への影響", caption: "何を守る必要があるか", body: <p>{spec.analysis.impact}</p> },
    {
      title: "チームの判断",
      caption: "見落としやすい条件は何か",
      body: (
        <>
          <p>{lab.rule.task}</p>
          <p className="reveal">{lab.rule.oversight}</p>
        </>
      ),
    },
  ];
  const current = points[position];
  return (
    <div className="stage">
      <div className="card">
        <h3>結果から判断の流れをたどる</h3>
        <div className="tl">
          {points.map(({ title, caption }, index) => (
            <button
              className={"nd vis" + (position === index ? " at" : "")}
              key={title}
              onClick={() => setPosition(index)}
              aria-pressed={position === index}
            >
              <i>{index + 1}</i>
              <span>
                <b>{title}</b>
                <small>{caption}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="act">
          <button className="btn sm" disabled={!position} onClick={() => setPosition(position - 1)}>
            一つ戻る
          </button>
          <button
            className="btn sm"
            disabled={position === points.length - 1}
            onClick={() => setPosition(position + 1)}
          >
            一つ進む
          </button>
        </div>
      </div>
      <div className="card" aria-live="polite">
        <h3>{current.title}</h3>
        {current.body}
      </div>
    </div>
  );
}

function RuleWorkshop({
  lab,
  code,
  onChange,
}: {
  lab: WebLesson["lab"];
  code: string;
  onChange: (value: string) => void;
}) {
  const [result, setResult] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  function edit(value: string) {
    setResult(null);
    onChange(value);
  }
  return (
    <div className="patch-workshop">
      <div className="card">
        <h3>修正する場所を探す</h3>
        <p>{lab.rule.task}</p>
        <ul className="case-list">
          {lab.rule.terms.map(([term, meaning]) => (
            <li key={term}>
              <code>{term}</code>　{meaning}
            </li>
          ))}
        </ul>
        <label className="patch-label" htmlFor="patch-code">
          修正するコード（教材用の判定式）
        </label>
        <textarea
          className="patch-editor case-editor"
          id="patch-code"
          value={code}
          maxLength={600}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          onChange={(e) => edit(e.target.value)}
        />
        <div className="act">
          <button className="btn primary" onClick={() => setResult(checkRule(lab, code))}>
            修正内容をチェック
          </button>
          <button className="btn" onClick={() => edit(ruleExample(lab, false))}>
            元のコードに戻す
          </button>
          <button className="btn" disabled={hint} onClick={() => setHint(true)}>
            修正のヒントを見る
          </button>
        </div>
        {hint && (
          <p className="reveal">
            すべての条件を同時に満たすときだけ許可します。例として、2つの条件なら{" "}
            <code>return a &amp;&amp; b;</code> と書けます。
          </p>
        )}
        <p className="console-empty">
          演習の判定式は一覧の変数と &amp;&amp;
          で書いてください。入力は文字列として確認します。実行や製品への反映は行いません。
        </p>
      </div>
      <section className="card" aria-label="修正チェックの結果" aria-live="polite">
        <h3>修正チェックの結果</h3>
        {result === null ? (
          <p className="console-empty">コードを編集してチェックすると、結果が表示されます。</p>
        ) : (
          <>
            <span className={result ? "pill amber" : "pill green"}>
              {result ? "修正を見直してください" : "判定式の修正条件を満たしました"}
            </span>
            <p>{result || "次の章で製品の修正方針と照らし合わせましょう。"}</p>
          </>
        )}
      </section>
    </div>
  );
}

export function WebLessonView({ lesson, state }: { lesson: WebLesson; state: LearnerState }) {
  const { metadata, spec, lab } = lesson;
  const connection = usePractice(lesson);
  const { analysis, comparison } = spec;
  const next = webLessons[webLessons.indexOf(lesson) + 1];
  const [draft, setDraft] = useState(() => readDraft(lesson));
  const latestDraft = useRef(draft);
  const [saveFailed, setSaveFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const answered = Object.values(draft.answers).filter((a) => a.trim()).length;
  const advisory = spec.evidence.references.find((ref) => ref.type === "vendor-advisory");

  function change(patch: Partial<LessonDraft>) {
    // 検証の通信中に編集されたメモも残す。
    const updated = { ...latestDraft.current, ...patch };
    latestDraft.current = updated;
    setDraft(updated);
    setSaveFailed(!saveLocal(lesson.storageKey, updated));
  }

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  function renderPhase(index: number) {
    switch (index) {
      case 0:
        return (
          <div className="stage">
            <div className="card">
              <Step step={spec.steps[0]} />
              <label className="case-memo">
                <strong>検証前の予想</strong>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={draft.prediction}
                  onChange={(e) => change({ prediction: e.target.value })}
                  placeholder="結果とその理由を書いてみましょう。"
                />
              </label>
            </div>
            <div className="card">
              <h3>修正前の記録</h3>
              <div className="log">
                {lab.simulate(baseline).map(({ label, value }) => (
                  <div key={label}>
                    <span className="t">{label}</span>　{value}
                  </div>
                ))}
              </div>
              <p>{comparison.vulnerable}</p>
            </div>
          </div>
        );
      case 1:
        return (
          <>
            <div className="stage">
              {spec.steps.slice(1, 3).map((step) => (
                <div key={step.id} className="card">
                  <Step step={step} />
                </div>
              ))}
            </div>
            <div className="card case-block">
              <h3>観察結果を確認する</h3>
              <WebCasePractice
                lab={lab}
                connection={connection}
                observe
                draft={draft.observation}
                onChange={(observation) => change({ observation })}
              />
              <label className="case-memo">
                <strong>観察メモ</strong>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={draft.memo}
                  onChange={(e) => change({ memo: e.target.value })}
                  placeholder="設定を変えても残った問題は何ですか。"
                />
              </label>
            </div>
          </>
        );
      case 2:
        return <DecisionReview lesson={lesson} observation={draft.observation} />;
      case 3:
        return <RuleWorkshop lab={lab} code={draft.code} onChange={(code) => change({ code })} />;
      case 4:
        return (
          <div className="stage">
            <div className="card">
              <h3>製品の修正方針</h3>
              <p>{analysis.remediation}</p>
              {advisory && (
                <a href={advisory.url} target="_blank" rel="noopener noreferrer">
                  {advisory.title} ↗
                </a>
              )}
            </div>
            <div className="card">
              <h3>教材用の判定式の修正例</h3>
              <div className="diff">
                <div className="del">- {ruleExample(lab, false)}</div>
                <div className="add">+ {ruleExample(lab, true)}</div>
              </div>
              <p>
                これは架空のチームが使う判定式です。製品に関する情報は公式の勧告で確認してください。
              </p>
              <h3>自分の判定式</h3>
              <pre className="case-code">{draft.code}</pre>
            </div>
          </div>
        );
      case 5:
        return (
          <>
            <div className="card">
              <Step step={spec.steps[3]} />
              <p className="console-empty">
                Step 2の記録を残し、ここでは初期値から独立して設定を変えられます。
              </p>
              {draft.observation.verified && (
                <button
                  className="btn sm"
                  onClick={() => change({ settings: draft.observation.settings, verified: false })}
                >
                  Step 2の設定を引き継ぐ
                </button>
              )}
              <WebCasePractice lab={lab} connection={connection} draft={draft} onChange={change} />
            </div>
            <div className="card case-block">
              <h3>修正前後の違い</h3>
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
              <ul className="case-list">
                {spec.prevention.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="card case-block case-assessment">
              <h3>
                確認課題　{answered} / {spec.assessment.length} 回答
              </h3>
              <p className="console-empty">
                観察した結果を根拠に説明しましょう。回答の送信や自動採点はありません。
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
            </div>
          </>
        );
    }
  }

  return (
    <>
      <h1 className="t" tabIndex={-1} ref={heading}>
        {metadata.title}
      </h1>
      <div className="facts" style={{ marginTop: "8px" }}>
        <div>
          <span>CVE</span>
          {spec.evidence.cves.join(" / ")}
        </div>
        <div>
          <span>製品</span>
          {spec.case.product}
        </div>
        <div>
          <span>所要時間</span>
          {spec.durationMinutes}分
        </div>
      </div>
      <PracticeEnvironment connection={connection} />
      <div className="pro">
        <h2>概要</h2>
      </div>
      <div className="prb">
        <p className="case-background">{spec.case.background}</p>
        <b>学習目標</b>
        <ul className="case-list">
          {spec.objectives.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="case-meta">
          対象　{spec.audience}
          <br />
          前提　{spec.prerequisites.join("、")}
        </p>
        <details className="case-evidence">
          <summary>対象バージョン・出典・ライセンス</summary>
          <p className="case-meta">
            {spec.case.affectedVersions} 現在の推奨版は最新の公式情報で確認してください。
          </p>
          <div className="case-sources">
            <strong>出典</strong>
            {spec.evidence.references.map(({ title, url }) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                {title} ↗
              </a>
            ))}
          </div>
          <p className="case-meta">
            教材 v{metadata.version} ·{" "}
            <a href={spec.license.url} target="_blank" rel="noopener noreferrer">
              {spec.license.name}
            </a>
            　{spec.license.attribution}
          </p>
        </details>
      </div>
      {saveFailed && (
        <p className="case-warning" role="alert">
          記録を保存できません。この画面を離れると変更内容が失われます。
        </p>
      )}
      <LessonPhaseList
        state={state}
        leads={leads}
        renderPhase={renderPhase}
        afterComplete={
          <div className="case-next">
            {connection.session?.state === "running" && (
              <button
                className="btn"
                onClick={() =>
                  document
                    .querySelector(".practice-environment")
                    ?.scrollIntoView({ block: "start" })
                }
              >
                演習環境の停止・削除へ ↑
              </button>
            )}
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
        }
      />
    </>
  );
}
