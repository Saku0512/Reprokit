import { expect, test } from "@playwright/test";

const labs = [
  ["CVE-2017-5638", "reprokit/struts2-s2-045"],
  ["CVE-2021-44228", "reprokit/log4j-cve-2021-44228"],
  ["CVE-2025-29927", "reprokit/nextjs-cve-2025-29927"],
  ["CVE-2022-22965", "reprokit/spring-cve-2022-22965"],
  ["CVE-2022-22947", "reprokit/spring-cve-2022-22947"],
];

test("5件の対象製品教材を表示し、共通RunnerでPrepareから削除まで操作する", async ({ page }) => {
  const calls = [];
  const id = "11111111-1111-4111-8111-111111111111";
  let session = null;
  await page.route("**/api/labs**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const body = request.postDataJSON();
    calls.push({ path, method: request.method(), body });
    if (path === "/api/labs" && request.method() === "POST") {
      session = {
        labSessionId: id,
        labId: "reprokit/struts2-s2-045",
        state: "prepared",
        safetyChecked: true,
        externalExposure: false,
        endpoints: [{ service: "struts2", address: "127.0.0.1", port: 18180 }],
        resources: { containers: [], networks: [], volumes: [] },
        retainedVolumes: [],
        failure: null,
      };
    } else if (path === `/api/labs/${id}/start`) {
      expect(body).toEqual({ confirmed: true });
      session.state = "running";
    } else if (path === `/api/labs/${id}/stop`) session.state = "stopped";
    else if (path === `/api/labs/${id}` && request.method() === "DELETE") session.state = "deleted";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(session),
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "対象製品Lab 5" }).click();
  const cards = page.locator(".live-lesson-card");
  await expect(cards).toHaveCount(5);
  for (const [index, [cve]] of labs.entries()) {
    await cards.nth(index).click();
    await expect(page.locator(".facts")).toContainText(cve);
    await expect(page.locator(".outline-step")).toHaveCount(6);
    await page.getByRole("button", { name: "← 教材一覧へ戻る" }).click();
  }
  await cards.first().click();
  await expect(page.locator(".outline-step:disabled")).toHaveCount(6);
  await page.getByRole("button", { name: "学習を開始する ↓" }).click();
  await page.locator("#live-step-0 textarea").fill("観察した内容");
  await page.locator("#live-step-0").getByRole("button", { name: "次へ" }).click();
  await expect(page.locator(".stage")).toHaveCount(2);
  await expect(page.locator(".outline-step:disabled")).toHaveCount(4);
  await page.reload();
  await cards.first().click();
  await expect(page.locator(".stage")).toHaveCount(2);
  await expect(page.locator("#live-step-0 textarea")).toHaveValue("観察した内容");
  const prepare = page.getByRole("button", { name: "Prepare" });
  const start = page.getByRole("button", { name: "起動", exact: true });
  await expect(start).toBeDisabled();
  await prepare.click();
  await expect(page.getByText("状態: 準備済み")).toBeVisible();
  await expect(start).toBeDisabled();
  await page.getByRole("checkbox").check();
  await start.click();
  await expect(page.getByText("状態: 稼働中")).toBeVisible();
  await expect(page.getByRole("link", { name: "対象製品を開く ↗" })).toHaveAttribute(
    "href",
    "http://127.0.0.1:18180",
  );
  await page.getByRole("button", { name: "停止" }).click();
  await expect(page.getByText("状態: 停止済み")).toBeVisible();
  await page.getByRole("button", { name: "削除" }).click();
  await expect(page.getByText("状態: 未準備")).toBeVisible();
  expect(calls.find(({ path }) => path === "/api/labs").body).toEqual({
    lessonId: "web-live/struts2-s2-045",
    lessonVersion: "1.0.0",
    labRef: "vulnerable",
  });
  expect(calls.map(({ path }) => path)).toEqual([
    "/api/labs",
    `/api/labs/${id}/start`,
    `/api/labs/${id}/stop`,
    `/api/labs/${id}`,
  ]);
});

test("小画面でも対象製品Labの6段階と操作が画面内に収まる", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto("/");
  await page.locator(".live-lesson-card").first().click();
  await expect(page.locator(".live-outline")).toBeVisible();
  await page.getByRole("button", { name: "学習を開始する ↓" }).click();
  await expect(page.locator("#live-step-0")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
});

test("保存済みLabの状態取得に失敗しても同じIDで再取得できる", async ({ page }) => {
  const id = "22222222-2222-4222-8222-222222222222";
  await page.addInitScript((stored) => {
    localStorage.setItem("reprokit:live:web-live/struts2-s2-045:session", JSON.stringify(stored));
  }, id);
  let requests = 0;
  await page.route(`**/api/labs/${id}`, async (route) => {
    requests++;
    await route.fulfill({
      status: requests === 1 ? 502 : 200,
      contentType: "application/json",
      body: JSON.stringify(
        requests === 1
          ? { failure: "temporary outage" }
          : {
              labSessionId: id,
              labId: "reprokit/struts2-s2-045",
              state: "prepared",
              safetyChecked: true,
              externalExposure: false,
              endpoints: [{ service: "struts2", address: "127.0.0.1", port: 18180 }],
              failure: null,
            },
      ),
    });
  });
  await page.goto("/");
  await page.locator(".live-lesson-card").first().click();
  await expect(page.getByRole("alert")).toContainText("状態を確認できません");
  await expect(page.getByText("状態: 状態未確認")).toBeVisible();
  await expect(page.getByRole("button", { name: "Prepare" })).toBeDisabled();
  await page.getByRole("button", { name: "状態を再取得" }).click();
  await expect(page.getByText("状態: 準備済み")).toBeVisible();
  expect(requests).toBe(2);
});
