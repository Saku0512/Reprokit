import { test, expect } from "@playwright/test";

async function deploy(page) {
  await page.getByRole("button", { name: /DEPLOY/ }).click();
  const dialog = page.getByRole("dialog");
  const start = dialog.getByRole("button", { name: "起動する" });
  await expect(start).toBeDisabled();
  await dialog.getByRole("checkbox").check();
  await start.click();
  await expect(page.locator(".tm .st")).toHaveText("RUNNING");
}

async function destroy(page) {
  await page.getByRole("button", { name: /DESTROY/ }).click();
  await page.getByRole("button", { name: "削除する", exact: true }).click();
  await expect(page.locator(".tm .st")).toHaveText("READY");
}

async function openTab(page, step) {
  const [tab] = await Promise.all([
    page.context().waitForEvent("page"),
    page.locator(".tm a").nth(step).click(),
  ]);
  await expect(tab.getByText("ローカル演習環境に接続中")).toBeVisible();
  return tab;
}

for (const width of [1440, 390]) {
  test(
    "Web教材をローカル演習に接続し、別タブでの検証・再開・削除まで確認する（" + width + "px）",
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      const requests = [];
      page.context().on("request", (request) => {
        if (request.method() === "POST") requests.push(request);
      });
      await page.goto("/");
      await page.locator(".web-lesson-card").first().click();
      await page.getByRole("button", { name: /DEPLOY/ }).click();
      await page.getByRole("button", { name: "やめる" }).click();
      expect(requests).toHaveLength(0);
      await deploy(page);
      await expect(page.locator(".tm a")).toHaveCount(2);
      await page.getByRole("button", { name: /学習を開始/ }).click();
      await page.locator("#phase-0 textarea").fill("送信しない予想");
      await page.locator("#phase-0 [data-a=next]").click();
      const observe = page.locator("#phase-1");
      await observe.getByRole("button", { name: "演習結果を取り込む" }).click();
      await expect(observe).toContainText("まだ検証結果がありません");
      const tab = await openTab(page, 0);
      await tab.locator("select").nth(0).selectOption("1");
      await tab.locator("select").nth(1).selectOption("1");
      await tab.getByRole("button", { name: "変更を検証する" }).click();
      await expect(tab.getByText(/演習環境で検証済み/)).toBeVisible();
      await page.bringToFront();
      await observe.getByRole("button", { name: "演習結果を取り込む" }).click();
      await expect(observe).toContainText("検証結果を取り込みました");
      await expect(observe.locator("select").nth(1)).toHaveValue("1");
      await expect(observe.locator("tbody td").nth(1)).toHaveText("2.5.10.1");
      await observe.locator("textarea").fill("送信しない観察メモ");
      for (let i = 1; i < 5; i++) await page.locator("#phase-" + i + " [data-a=next]").click();
      const verify = page.locator("#phase-5");
      await verify.getByRole("button", { name: "Step 2の設定を引き継ぐ" }).click();
      await verify.locator("select").nth(1).selectOption("2");
      await verify.getByRole("button", { name: "変更を検証する" }).click();
      await expect(verify.getByText(/演習環境で検証済み/)).toBeVisible();
      const comparison = await openTab(page, 1);
      await expect(comparison.locator("td[data-result=pass]")).toHaveCount(3);
      await comparison.close();
      await page.bringToFront();
      await page.reload();
      await page.locator(".web-lesson-card").first().click();
      await expect(page.locator(".tm .st")).toHaveText("RUNNING");
      await page.getByRole("button", { name: /STOP/ }).click();
      await expect(page.locator(".tm .st")).toHaveText("STOPPED");
      await expect(observe.getByRole("button", { name: "変更を検証する" })).toBeDisabled();
      await deploy(page);
      await tab.reload();
      await expect(tab.getByText(/開き直してください/)).toBeVisible();
      await tab.close();
      await expect(verify.getByText(/演習環境で検証済み/)).toBeVisible();
      await destroy(page);
      await expect(observe.locator("textarea")).toHaveValue("送信しない観察メモ");
      await expect(page.locator("#phase-0 textarea")).toHaveValue("送信しない予想");
      await deploy(page);
      await observe.getByRole("button", { name: "演習結果を取り込む" }).click();
      await expect(observe).toContainText("まだ検証結果がありません");
      await destroy(page);
      for (const request of requests) {
        expect(new URL(request.url()).pathname).toMatch(/^\/practice\/browser\/struts-rollout\//);
        expect(request.postData()).not.toContain("送信しない");
        expect(request.headers()["x-reprokit-session"]).toBeUndefined();
      }
    },
  );
}

test("5教材それぞれの演習環境が独立し、接続失敗を成功として表示しない", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator(".web-lesson-card");
  const home = page.getByRole("button", { name: "← 教材一覧へ戻る" });
  for (let i = 0; i < 5; i++) {
    await cards.nth(i).click();
    await expect(page.locator(".tm .st")).toHaveText("READY");
    await deploy(page);
    const tab = await openTab(page, 0);
    await expect(tab.locator("h1")).toHaveText(await page.locator("h1").innerText());
    await tab.getByRole("button", { name: "変更を検証する" }).click();
    await expect(tab.getByText(/演習環境で検証済み/)).toBeVisible();
    await tab.close();
    await home.click();
  }
  for (let i = 0; i < 5; i++) {
    await cards.nth(i).click();
    await expect(page.locator(".tm .st")).toHaveText("RUNNING");
    await destroy(page);
    await home.click();
  }
  await cards.first().click();
  await page.route("**/practice/browser/struts-rollout/start", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.getByRole("button", { name: /DEPLOY/ }).click();
  await page.getByRole("dialog").getByRole("checkbox").check();
  await page.getByRole("button", { name: "起動する", exact: true }).click();
  await expect(page.locator(".tm .st")).toHaveText("接続エラー");
  await expect(page.locator(".tm a")).toHaveCount(0);
  await page.getByRole("button", { name: "状態を再取得" }).click();
  await expect(page.locator(".tm .st")).toHaveText("READY");
});

test("演習APIのない旧サーバーとDockerの障害を区別して再接続できる", async ({ page }) => {
  await page.goto("/");
  const path = "**/practice/browser/struts-rollout";
  await page.route(path, (route) => route.fulfill({ status: 404 }));
  await page.locator(".web-lesson-card").first().click();
  await expect(page.getByRole("alert")).toContainText("演習用のAPIが見つかりません");
  await page.unroute(path);
  await page.route(path, (route) => route.fulfill({ status: 502 }));
  await page.getByRole("button", { name: "状態を再取得" }).click();
  await expect(page.getByRole("alert")).toContainText("Docker Engine");
  await page.unroute(path);
  await page.getByRole("button", { name: "状態を再取得" }).click();
  await expect(page.locator(".tm .st")).toHaveText("READY");
  await expect(page.locator(".practice-environment .r1")).toContainText("プレビュー");
});
