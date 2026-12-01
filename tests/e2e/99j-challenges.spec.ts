import { expect, test, type Page } from "@playwright/test";
import { installWallet, login } from "./wallet";

/**
 * Thách đấu điểm (17d): chơi xong → nút "Thách đấu" của hub tạo link ?challenge=MÃ từ điểm đã lưu trên máy chủ;
 * bạn bè mở link → banner + lượt chơi gắn thách đấu → vượt điểm thì hub báo "Bạn đã vượt…".
 * Game mẫu Star Jar (e2e-star-jar, tạo ở 94-save-state): mỗi lần bấm hũ = 1 sao, ván 10 giây.
 */
async function playRun(page: Page, clicks: number) {
  const game = page.frameLocator("iframe");
  await expect(game.getByTestId("log")).toContainText("init: standalone=false canSubmitScore=true");
  for (let i = 0; i < clicks; i++) await game.locator("#jar").click();
  await expect(game.getByTestId("log")).toContainText("scoreResult", { timeout: 25_000 });
}

test("thách đấu điểm: tạo link từ điểm đã lưu, bạn bè vượt điểm, kết quả trên máy chủ", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await installWallet(page, "player");
  await page.goto("/");
  await login(page, "player");
  await page.goto("/games/e2e-star-jar");

  // Chưa chơi ván nào → chưa có nút thách đấu; API báo cần điểm vừa lưu
  await expect(page.getByTestId("challenge-button")).toHaveCount(0);

  await playRun(page, 2);
  // Thông báo "đã lưu điểm" nằm đè đáy khung game → đóng trước
  await page.getByRole("button", { name: "Đóng" }).click();
  await page.getByTestId("challenge-button").click();
  const sheet = page.getByTestId("share-sheet");
  await expect(sheet).toContainText("vượt được không?");
  const link = await sheet.locator("input").inputValue();
  const code = new URL(link).searchParams.get("challenge")!;
  expect(code).toMatch(/^[A-Z2-9]{8}$/);
  expect(new URL(link).pathname).toBe("/games/e2e-star-jar");
  expect(new URL(link).searchParams.get("score")).toBeNull();
  await sheet.getByRole("button", { name: "Đóng" }).click();

  const info = await (await page.request.get(`/api/v1/challenges/${code}`)).json();
  expect(info).toMatchObject({ code, game: "e2e-star-jar", target: 2, order: "DESC", isMine: true, taken: 0, beatenBy: 0, expired: false });

  // Chủ thách đấu mở lại link của mình → banner "thách đấu của bạn", lượt chơi không tính vào thách đấu
  await page.goto(`/games/e2e-star-jar?challenge=${code}`);
  await expect(page.getByTestId("challenge-banner")).toContainText("Đây là thách đấu của bạn (2)");

  // Bạn bè (ví admin) mở link → banner, chơi 3 sao → vượt
  const ctx = await browser.newContext({ locale: "vi-VN" });
  const friend = await ctx.newPage();
  await installWallet(friend, "admin");
  await friend.goto("/");
  await login(friend, "admin");
  await friend.goto(link);
  const banner = friend.getByTestId("challenge-banner");
  await expect(banner).toContainText("thách bạn vượt 2 điểm");
  const started = friend.waitForResponse((r) => r.url().endsWith("/api/v1/games/e2e-star-jar/sessions") && r.request().method() === "POST");
  const runDone = playRun(friend, 3);
  expect(JSON.parse((await started).request().postData() ?? "{}")).toEqual({ challenge: code });
  await runDone;
  await expect(friend.getByText(/Bạn đã vượt thách đấu của/)).toBeVisible();
  await expect(banner).toContainText("bạn đã vượt (3)");

  const after = await (await friend.request.get(`/api/v1/challenges/${code}`)).json();
  expect(after).toMatchObject({ taken: 1, beatenBy: 1, isMine: false, me: { best: 3, attempts: 1, beaten: true } });
  expect(after.entries[0]).toMatchObject({ best: 3, beaten: true, attempts: 1 });
  await ctx.close();

  // Mã sai / không đăng nhập
  expect((await page.request.get("/api/v1/challenges/ZZZZZZZZ")).status()).toBe(404);
  expect((await page.request.get("/api/v1/challenges/nope")).status()).toBe(404);
  const anon = await browser.newContext();
  expect([401, 403]).toContain((await anon.request.post("/api/v1/games/e2e-star-jar/challenges", { data: {} })).status());
  await anon.close();
});
