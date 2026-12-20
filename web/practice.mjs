import { randomBytes, randomUUID } from "node:crypto";
import { tsImport } from "tsx/esm/api";

// 教材と同じ固定の判定処理だけを使う。受講者の入力は3個の選択番号に限定する。
const { webCveLabs, isValidSettings } = await tsImport(
  "./src/learner/web-cve-labs.ts",
  import.meta.url,
);
const labs = new Map(webCveLabs.map((lab) => [lab.labId, lab]));
const lifetimeSeconds = 3600;
const version = "1.0.0";

// 教材内の全選択肢を固定の配備記録にする。ブラウザの入力は含めない。
export function practiceRecords(lab) {
  const records = {};
  const [a, b, c] = lab.controls.map((control) => control.length - 1);
  for (let i = 0; i < a; i++)
    for (let j = 0; j < b; j++)
      for (let k = 0; k < c; k++) records[[i, j, k].join("-")] = lab.simulate([i, j, k]);
  return JSON.stringify({ labId: lab.labId, version, records });
}

async function docker(runner, action, lab, id, settings) {
  const response = await fetch(runner.origin + "/_practice", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(action === "start" ? 90000 : 30000),
    headers: {
      "Content-Type": "application/json",
      "X-Reprokit-Practice-Key": runner.token,
      Origin: runner.origin,
    },
    body: JSON.stringify({
      action,
      id,
      labId: lab.labId,
      records: action === "start" && !id ? practiceRecords(lab) : undefined,
      selection: action === "read" ? (settings ?? [0, 0, 0]).join("-") : undefined,
    }),
  });
  if (!response.ok) throw new Error("Docker operation failed");
  const value = await response.json();
  if (!value.id || (id && value.id !== id)) throw new Error("Invalid practice session");
  return value;
}

export function practiceHandler({ cookieValue, requestBody, practiceRunner }) {
  const mode = practiceRunner ? "docker" : "preview";
  const sessions = new Map();
  function remove(key) {
    clearTimeout(sessions.get(key)?.timer);
    sessions.delete(key);
  }
  async function expire(key) {
    const entry = sessions.get(key);
    if (!entry) return;
    if (!entry.pending) {
      try {
        if (entry.id) await docker(practiceRunner, "destroy", entry.lab, entry.id);
        remove(key);
        return;
      } catch {
        // Dockerが一時的に停止している間も回収対象を保持する。
      }
    }
    entry.timer = setTimeout(() => void expire(key), 30000);
    entry.timer.unref();
  }

  return async function practice(request, response, url, ownOrigin) {
    const fail = (status) => response.writeHead(status).end();
    const route =
      /^\/practice\/(browser\/[a-z0-9-]+)(?:\/(start|stop|destroy|observe|verify))?$/.exec(
        url.pathname,
      );
    const lab = route && labs.get(route[1]);
    if (!lab || url.search) return fail(404);
    const action = route[2];
    if (request.method !== (action ? "POST" : "GET")) return fail(405);
    if (
      request.headers["x-reprokit-practice"] !== "1" ||
      (action && request.headers.origin !== ownOrigin)
    )
      return fail(403);

    let body;
    const evaluate = action === "observe" || action === "verify";
    if (action) {
      if (request.headers["content-type"] !== "application/json") return fail(415);
      try {
        body = JSON.parse((await requestBody(request, 1024))?.toString() ?? "");
      } catch (error) {
        return fail(error.code === "REQUEST_TOO_LARGE" ? 413 : 400);
      }
      if (
        !body ||
        Object.keys(body).sort().join(",") !==
          (evaluate ? "generation,settings,version" : "generation,version") ||
        body.version !== version ||
        (evaluate && !isValidSettings(lab, body.settings))
      )
        return fail(400);
    }
    // Cookieは教材のパスとローカルWebサーバーごとに分離する。世代番号には認証情報を含めない。
    const path = "/practice/" + lab.labId;
    const name = "reprokit_practice_" + request.socket.localPort + "_" + lab.labId.split("/")[1];
    const key = cookieValue(request, name);
    let entry = sessions.get(key);
    if (entry && (entry.lab !== lab || entry.session.expiresAt <= Date.now())) entry = null;
    let session = entry?.session;
    const setCookie = (value, age) =>
      response.setHeader(
        "Set-Cookie",
        name + "=" + value + "; HttpOnly; SameSite=Strict; Path=" + path + "; Max-Age=" + age,
      );
    if (action && body.generation !== (session?.generation ?? null)) return fail(409);
    if (action === "start" && session?.state === "running") return fail(409);
    if (
      action &&
      action !== "start" &&
      (!session || (action !== "destroy" && session.state !== "running"))
    )
      return fail(409);

    // 同一世代への同時操作を直列化する。RunnerのIDはCookieや公開状態に含めない。
    while (entry?.pending) {
      await entry.pending;
      if (sessions.get(key) !== entry || (action && body.generation !== session.generation))
        return fail(409);
    }
    const fresh = action === "start" && !session;
    const owner = fresh ? randomBytes(32).toString("base64url") : key;
    if (fresh) {
      if (sessions.size >= (practiceRunner ? 5 : 128)) return fail(429);
      session = {
        labId: lab.labId,
        version,
        mode,
        expiresAt: Date.now() + lifetimeSeconds * 1000,
        observe: null,
        verify: null,
      };
      entry = { lab, session };
      sessions.set(owner, entry);
    }
    if (entry) {
      let finish;
      entry.pending = new Promise((resolve) => {
        finish = resolve;
      });
      try {
        const operation = !action || evaluate ? "read" : action;
        const actual = practiceRunner
          ? await docker(practiceRunner, operation, lab, entry.id, body?.settings)
          : null;
        if (action === "start") {
          if (actual && actual.state !== "running") throw new Error("Startup failed");
          entry.id = actual?.id;
          session.port = actual?.port;
          if (fresh) {
            session.expiresAt = Date.now() + lifetimeSeconds * 1000;
            entry.timer = setTimeout(() => void expire(owner), lifetimeSeconds * 1000);
            entry.timer.unref();
            setCookie(owner, lifetimeSeconds);
          }
          session.state = "running";
          session.generation = randomUUID();
        } else if (action === "destroy") {
          if (actual && actual.state !== "deleted") throw new Error("Cleanup failed");
          remove(key);
          setCookie("", 0);
          session = null;
        } else if (action === "stop" || actual?.state === "stopped") {
          if (actual && actual.state !== "stopped") throw new Error("Stop failed");
          if (session.state !== "stopped") session.generation = randomUUID();
          session.state = "stopped";
          delete session.port;
          if (evaluate) return fail(409);
        } else if (actual && (actual.state !== "running" || !Array.isArray(actual.checks))) {
          throw new Error("Docker response unavailable");
        } else if (evaluate) {
          session[action] = {
            settings: body.settings,
            checks: actual ? actual.checks : lab.simulate(body.settings),
            checkedAt: Date.now(),
          };
        }
      } catch {
        if (fresh) remove(owner);
        return fail(502);
      } finally {
        entry.pending = null;
        finish();
      }
    }
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.end(
      JSON.stringify(
        session ?? {
          labId: lab.labId,
          version,
          mode,
          state: "ready",
          generation: null,
          expiresAt: null,
          observe: null,
          verify: null,
        },
      ),
    );
  };
}
