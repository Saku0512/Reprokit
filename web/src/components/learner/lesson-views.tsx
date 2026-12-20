import type { StateProps } from "../../learner/lesson-data.ts";
import { useEffect, useRef } from "react";
import { L } from "../../learner/lesson-data.ts";
import { WebLessonView } from "./web-lesson-view.tsx";
import { webLessons } from "../../learner/web-lessons.ts";
import { lessonPhaseLeads, lessonPhases } from "./lesson-phases.tsx";
import { LessonEnvironment } from "./lesson-environment.tsx";
import { LessonOutline } from "./lesson-outline.tsx";
import { LessonPhaseList } from "./lesson-phase-list.tsx";

export function LessonDetail({
  state: S,
  onPhaseChange,
}: StateProps & { onPhaseChange: (phase: number) => void }) {
  const selected = webLessons.find((item) => item.metadata.id === S.webLessonId);
  const detail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = detail.current;
    if (!container) return;
    let frame = 0;
    const updatePosition = () => {
      const bounds = container.getBoundingClientRect();
      const top = Math.max(0, bounds.top) + Math.min(window.innerHeight * 0.25, 160);
      let phase = -1;
      for (const section of container.querySelectorAll<HTMLElement>("[data-phase]")) {
        if (section.getBoundingClientRect().top <= top) phase = Number(section.dataset.phase);
      }
      onPhaseChange(phase);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updatePosition);
    };
    container.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      container.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [onPhaseChange]);

  return (
    <div className="detail" ref={detail}>
      <div className="lesson-layout">
        <button className="back lesson-back" data-a="home">
          ← 教材一覧へ戻る
        </button>
        <LessonOutline state={S} />
        <div className="in">
          {selected ? (
            <WebLessonView lesson={selected} state={S} />
          ) : (
            <FileBrowserLesson state={S} />
          )}
        </div>
      </div>
    </div>
  );
}

function FileBrowserLesson({ state: S }: StateProps) {
  const lesson = L.find((item) => item.id === "fb")!;
  return (
    <>
      <h1 className="t">{lesson.title}</h1>
      <div className="facts" style={{ marginTop: "8px" }}>
        <div>
          <span>{"CVE"}</span>
          {lesson.cve}
        </div>
        <div>
          <span>{"製品"}</span>
          {lesson.product}
        </div>
        <div>
          <span>{"Labの出どころ"}</span>
          {lesson.src}
          {"（"}
          {lesson.sha}
          {"）"}
        </div>
      </div>
      <LessonEnvironment state={S} />
      <div className="pro">
        <h2>{"概要"}</h2>
      </div>
      <div className="prb">
        <p>{"File Browser 2.63.5 は、ブラウザからファイルを管理できるWebアプリケーションです。"}</p>
        <p>
          {lesson.cve}
          {
            " は、フック認証の設定でユーザー名やパスワードを外部コマンドへ渡す際、入力値がコマンドとして解釈されるコマンドインジェクションの脆弱性です。認証処理を通じて、意図しないコマンドが実行されるおそれがあります。"
          }
        </p>
        <p>
          {"この教材では脆弱版での挙動を観察し、原因と修正版での変化を確認します。"}
          <b>{"Labの画面は別タブで開きます。"}</b>
          {"実在のサイトには試さないでください。"}
        </p>
      </div>
      <LessonPhaseList
        state={S}
        leads={lessonPhaseLeads}
        renderPhase={(index) => {
          const Phase = lessonPhases[index];
          return <Phase lesson={lesson} state={S} />;
        }}
      />
    </>
  );
}
