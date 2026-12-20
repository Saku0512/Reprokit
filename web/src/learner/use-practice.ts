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
  state: "ready" | "running" | "stopped";
  labId: string;
  version: string;
  generation: string | null;
  expiresAt: number | null;
  observe: Result | null;
  verify: Result | null;
}

function validSession(s: Session, lesson: WebLesson) {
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
      const timeout = window.setTimeout(() => controller.abort(), 8000);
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
        setFailure("演習環境の状態を確認できません。接続を確認して、状態を再取得してください。");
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
