import { test } from "node:test";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdtemp, rm, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "../launch.mjs";
import { webCveLabs } from "../src/learner/web-cve-labs.ts";

// 通常の検証では起動しない。静的な教材用コンテナのみを専用の状態ディレクトリで扱う。
test(
  "Dockerの教材配信と観察・修正比較・停止・再開・回収を確認する",
  {
    skip: process.env.REPROKIT_RUN_DOCKER_TESTS !== "1",
    timeout: 300000,
  },
  async (t) => {
    const state = await mkdtemp(join(tmpdir(), "reprokit-practice-test-"));
    const dir = join(state, "practice");
    const app = await launch({ port: 0, dist: false, state });
    t.after(async () => {
      await app.close();
      assert.deepEqual(await readdir(dir), []);
      await rm(state, { recursive: true, force: true });
    });
    for (const lab of webCveLabs) {
      let cookie = "";
      let generation = null;
      async function send(action, settings) {
        const res = await fetch(
          app.origin + "/practice/" + lab.labId + (action ? "/" + action : ""),
          {
            method: action ? "POST" : "GET",
            headers: {
              Origin: app.origin,
              Cookie: cookie,
              "X-Reprokit-Practice": "1",
              "Content-Type": "application/json",
            },
            body: action ? JSON.stringify({ version: "1.0.0", generation, settings }) : undefined,
          },
        );
        assert.equal(res.status, 200, lab.labId + " " + action + " HTTP " + res.status);
        if (res.headers.has("set-cookie")) cookie = res.headers.get("set-cookie").split(";")[0];
        const value = await res.json();
        assert.equal(value.mode, "docker");
        generation = value.generation;
        return value;
      }
      assert.equal((await send()).state, "ready");
      assert.deepEqual(await readdir(dir), []);
      assert.equal((await send("start")).state, "running");
      const [file] = await readdir(dir);
      const saved = JSON.parse(await readFile(join(dir, file), "utf8"));
      assert.equal(saved.resources.containers.length, 2);
      assert.ok(saved.resources.containers.every((c) => c.state === "running"));
      assert.equal(saved.endpoints.length, 1);
      const [endpoint] = saved.endpoints;
      assert.equal(endpoint.address, "127.0.0.1");
      assert.equal((await send()).port, endpoint.port);
      const direct = await fetch("http://127.0.0.1:" + endpoint.port + "/0-0-0.json", {
        redirect: "error",
      });
      assert.deepEqual(await direct.json(), lab.simulate([0, 0, 0]));
      assert.deepEqual((await send("observe", [0, 0, 0])).observe.checks, lab.simulate([0, 0, 0]));
      const settings = lab.controls.map((c) => c.length - 2);
      assert.deepEqual((await send("verify", settings)).verify.checks, lab.simulate(settings));
      if (lab === webCveLabs[0]) {
        assert.equal((await send("stop")).state, "stopped");
        assert.equal((await send()).state, "stopped");
        assert.equal((await send("start")).state, "running");
        assert.equal((await send()).state, "running");
        // 専用の教材コンテナだけを外部停止し、古いRUNNINGが残らないことを確認する。
        assert.match(saved.project, /^reprokit_[0-9a-f]{12}$/);
        const name = saved.project + "-records-1";
        assert.ok(saved.resources.containers.some((c) => c.name === name));
        execFileSync("docker", ["stop", name], { timeout: 15000 });
        assert.equal((await send()).state, "stopped");
      }
      if (lab !== webCveLabs.at(-1)) {
        assert.equal((await send("destroy")).state, "ready");
        assert.deepEqual(await readdir(dir), []);
      }
    }
  },
);
