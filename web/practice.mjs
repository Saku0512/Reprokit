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

export function practiceHandler({ cookieValue, requestBody }) {
  const sessions = new Map();
  function remove(key) {
    clearTimeout(sessions.get(key)?.timer);
    sessions.delete(key);
  }
  function prune() {
    for (const [key, entry] of sessions) {
      if (entry.session.expiresAt <= Date.now()) remove(key);
    }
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
    prune();
    // Cookieは教材のパスとローカルWebサーバーごとに分離する。世代番号には認証情報を含めない。
    const path = "/practice/" + lab.labId;
    const name = "reprokit_practice_" + request.socket.localPort + "_" + lab.labId.split("/")[1];
    const key = cookieValue(request, name);
    const entry = sessions.get(key)?.session;
    let session = entry?.labId === lab.labId ? entry : null;
    const setCookie = (value, age) =>
      response.setHeader(
        "Set-Cookie",
        name + "=" + value + "; HttpOnly; SameSite=Strict; Path=" + path + "; Max-Age=" + age,
      );
    if (action && body.generation !== (session?.generation ?? null)) return fail(409);
    if (action === "start") {
      if (session?.state === "running") return fail(409);
      if (!session) {
        if (sessions.size >= 128) return fail(503);
        session = {
          mode: "preview",
          labId: lab.labId,
          version,
          expiresAt: Date.now() + lifetimeSeconds * 1000,
          observe: null,
          verify: null,
        };
        const id = randomBytes(32).toString("base64url");
        const timer = setTimeout(() => sessions.delete(id), lifetimeSeconds * 1000);
        timer.unref();
        sessions.set(id, { session, timer });
        setCookie(id, lifetimeSeconds);
      }
      session.state = "running";
      session.generation = randomUUID();
    } else if (action === "destroy") {
      if (!session) return fail(409);
      remove(key);
      setCookie("", 0);
      session = null;
    } else if (action) {
      if (session?.state !== "running") return fail(409);
      if (action === "stop") {
        session.state = "stopped";
        session.generation = randomUUID();
      } else {
        session[action] = {
          settings: body.settings,
          checks: lab.simulate(body.settings),
          checkedAt: Date.now(),
        };
      }
    }
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.end(
      JSON.stringify(
        session ?? {
          mode: "preview",
          labId: lab.labId,
          version,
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
