import { useCallback, useEffect, useRef, useState } from "react";
import type { WebLesson } from "./web-lessons.ts";
import type { Check, Settings } from "./web-cve-labs.ts";
import { isValidSettings } from "./web-cve-labs.ts";

export type PracticeStep = "observe" | "verify";
type Action = PracticeStep | "start" | "stop" | "destroy";
interface Result {
  settings: Settings;
  checks: Check[];
  checkedAt: number;
}
interface Session {
  mode: "docker" | "preview";
  port?: number;
  state: "ready" | "running" | "stopped";
  labId: string;
  version: string;
  generation: string | null;
  expiresAt: number | null;
  observe: Result | null;
  verify: Result | null;
}

function validSession(s: Session, lesson: WebLesson) {
  if (s.mode !== "docker" && s.mode !== "preview") return false;
  if (
    s.mode === "docker" &&
    s.state === "running" &&
    (!s.port || !Number.isInteger(s.port) || s.port < 1024 || s.port > 65535)
  )
    return false;
  if (s.labId !== lesson.lab.labId || s.version !== lesson.metadata.version) return false;
  if (s.state === "ready") return s.generation === null && s.observe === null && s.verify === null;
  if (!["running", "stopped"].includes(s.state) || !s.generation || !s.expiresAt) return false;
  return [s.observe, s.verify].every(
    (r) =>
      r === null ||
      (isValidSettings(lesson.lab, r.settings) &&
        Number.isFinite(r.checkedAt) &&
        Array.isArray(r.checks) &&
        r.checks.length === 3 &&
        r.checks.every(
          (check) =>
            typeof check?.label === "string" &&
            typeof check.value === "string" &&
            typeof check.hint === "string" &&
            typeof check.ok === "boolean",
        )),
  );
}

export function usePractice(lesson: WebLesson) {
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const request = useRef<AbortController | null>(null);
  const current = useRef<Session | null>(null);
  const mutating = useRef(false);

  const send = useCallback(
    async (action?: Action, settings?: Settings) => {
      if (mutating.current || (action && !current.current)) return;
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      mutating.current = Boolean(action);
      if (action) setBusy(true);
      const timeout = window.setTimeout(
        () => controller.abort(),
        action === "start" ? 95000 : action ? 35000 : 8000,
      );
      let status = 0;
      try {
        const response = await fetch(
          "/practice/" + lesson.lab.labId + (action ? "/" + action : ""),
          {
            method: action ? "POST" : "GET",
            credentials: "same-origin",
            cache: "no-store",
            redirect: "error",
            headers: {
              "X-Reprokit-Practice": "1",
              ...(action ? { "Content-Type": "application/json" } : {}),
            },
            body: action
              ? JSON.stringify({
                  version: lesson.metadata.version,
                  generation: current.current?.generation,
                  settings,
                })
              : undefined,
            signal: controller.signal,
          },
        );
        status = response.status;
        if (!response.ok) throw new Error();
        const value: Session = await response.json();
        if (request.current !== controller) return;
        if (!validSession(value, lesson)) throw new Error();
        if (action === "start" && value.state !== "running") throw new Error();
        if (action === "observe" || action === "verify") {
          const result = value[action];
          if (
            value.state !== "running" ||
            !result ||
            !settings?.every((v, i) => v === result.settings[i])
          )
            throw new Error();
        }
        current.current = value;
        setSession(value);
        setFailure("");
        return value;
      } catch {
        if (request.current !== controller) return;
        current.current = null;
        setSession(null);
        const messages: Record<number, string> = {
          404: "演習用のAPIが見つかりません。Reprokitを最新版で再起動し、ページを再読み込みしてください。",
          409: "別タブでの操作や停止により演習環境が変わりました。状態を再取得してください。",
          429: "このPCで起動できる演習は5件までです。使い終わった環境をDESTROYで削除してください。",
          502: "Dockerの演習環境から応答を確認できません。Docker EngineとComposeの稼働状況、初回はイメージを取得できる接続も確認してください。",
        };
        setFailure(
          messages[status] ??
            (controller.signal.aborted
              ? "応答が時間内に届きませんでした。少し待ってから状態を再取得してください。"
              : "ローカルのReprokitに接続できません。起動を確認して状態を再取得してください。"),
        );
      } finally {
        window.clearTimeout(timeout);
        if (request.current === controller) {
          request.current = null;
          mutating.current = false;
          setBusy(false);
        }
      }
    },
    [lesson],
  );

  useEffect(() => {
    function refresh() {
      if (!request.current) void send();
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      request.current?.abort();
      request.current = null;
    };
  }, [send]);

  useEffect(() => {
    if (!session?.expiresAt) return;
    const refresh = () => {
      if (!request.current) void send();
    };
    const timer = window.setInterval(refresh, 15000);
    const expiry = window.setTimeout(refresh, Math.max(0, session.expiresAt - Date.now() + 100));
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(expiry);
    };
  }, [session, send]);

  return { session, busy, failure, send };
}

export type PracticeConnection = ReturnType<typeof usePractice>;
