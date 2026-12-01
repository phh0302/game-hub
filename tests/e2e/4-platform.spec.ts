import { expect, test, type Page } from "@playwright/test";
import { installWallet, login } from "./wallet";

/**
 * Platform API: game chạy trên domain khác (127.0.0.1) gọi Client API của hub (localhost).
 * 127.0.0.1:3000 và localhost:3000 là 2 origin khác nhau → kiểm tra được CORS + domain được phép.
 */
const HUB = "http://localhost:3000";
const GAME_ORIGIN = "http://127.0.0.1:3000";

async function hubApi<T = unknown>(page: Page, path: string, method = "GET", body?: unknown) {
  return page.evaluate(
    async ({ path, method, body }) => {
      const res = await fetch(`/api/v1${path}`, {
        method,
        headers: body === undefined ? {} : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: res.status, data: (await res.json().catch(() => null)) as unknown };
    },
    { path, method, body },
  ) as Promise<{ status: number; data: T }>;
}

test("Platform API: game ngoài hub đăng nhập khách / ví, nộp điểm, bảng xếp hạng; khóa bị thu hồi thì ngừng", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);

  // ── Developer (ví admin) tạo studio + game, khai báo domain, tạo key qua giao diện ──
  await installWallet(page, "admin");
  await page.goto("/");
  await login(page, "admin");
  const studio = await hubApi(page, "/developer/studio");
  if (studio.status !== 200 || !(studio.data as { studio: unknown }).studio) {
    const created = await hubApi(page, "/developer/studio", "POST", { name: "E2E Studio", slug: "e2e-studio", acceptTerms: true });
    expect(created.status).toBe(201);
  }
  const game = await hubApi<{ game: { id: string } }>(page, "/developer/games", "POST", {
    slug: "e2e-tap-rush",
    translations: [{ locale: "vi", name: "E2E Tap Rush" }],
  });
  let gameId = game.data?.game?.id;
  if (game.status === 409) {
    // Lần chạy lại (retry) – game đã tạo ở lần trước
    const list = await hubApi<{ games: { id: string; slug: string }[] }>(page, "/developer/games");
    gameId = list.data.games.find((g) => g.slug === "e2e-tap-rush")!.id;
  } else {
    expect(game.status).toBe(201);
  }

  await page.goto(`/developer/games/${gameId}`);
  // Developer xem được luật chấm điểm (chỉ xem) – bảng mặc định, chưa giới hạn
  const rules = page.getByTestId("game-rules");
  await expect(rules).toContainText("Lượt chơi dài tối đa");
  await expect(page.getByRole("cell", { name: "default", exact: false }).first()).toBeVisible();
  await page.getByLabel("Domain được gọi API (mỗi dòng 1 domain)").fill(GAME_ORIGIN);
  await page.getByRole("button", { name: "Lưu domain" }).click();
  await expect(page.getByText("Đã lưu domain.")).toBeVisible();
  // Điều khoản Platform API: chưa đồng ý → không tạo được key (lần đầu chạy); đồng ý trên giao diện rồi mới tạo
  const createBtn = page.getByRole("button", { name: "+ Tạo key" });
  const termsBox = page.getByTestId("platform-terms");
  await expect(createBtn.or(termsBox)).toBeVisible();
  if (await termsBox.isVisible()) {
    const blocked = await hubApi<{ error: { code: string } }>(page, `/developer/games/${gameId}/keys`, "POST", { kind: "PUBLISHABLE" });
    expect(blocked.status).toBe(403);
    expect(blocked.data.error.code).toBe("PLATFORM_TERMS_NOT_ACCEPTED");
    await expect(termsBox.getByRole("link", { name: /Đọc điều khoản/ })).toHaveAttribute("href", "/terms/platform");
    const accept = termsBox.getByRole("button", { name: "Đồng ý" });
    await expect(accept).toBeDisabled();
    await termsBox.getByLabel("Tôi đã đọc và đồng ý thay mặt studio").check();
    await accept.click();
    await expect(page.getByText("Đã đồng ý Điều khoản Platform API.")).toBeVisible();
  }
  await createBtn.click();
  const key = (await page.getByTestId("new-api-key").textContent())!.trim();
  expect(key).toMatch(/^pk_live_[0-9A-Za-z]{32}$/);

  // ── Người chơi mở game trên domain khác ──
  const ctx = await browser.newContext({ locale: "vi-VN" });
  const game2 = await ctx.newPage();
  await installWallet(game2, "player");
  await game2.goto(`${GAME_ORIGIN}/demo/index.html?key=${key}&api=${encodeURIComponent(HUB)}`);
  await expect(game2.getByTestId("status")).toHaveText("Đã kết nối project: E2E Tap Rush");

  // Chơi khách
  await game2.getByRole("button", { name: "Chơi khách" }).click();
  await expect(game2.getByTestId("player")).toContainText("(khách)");
  await game2.getByRole("button", { name: "Bắt đầu" }).click();
  for (let i = 0; i < 5; i++) await game2.getByRole("button", { name: "BẤM!" }).click();
  await expect(game2.getByTestId("result")).toContainText("Đã lưu 5 điểm", { timeout: 20_000 });
  await expect(game2.getByTestId("board")).toContainText("– 5");

  // Đăng nhập ví (SIWE ghi domain của game)
  await game2.getByRole("button", { name: "Đăng xuất" }).click();
  await game2.getByRole("button", { name: "Đăng nhập ví" }).click();
  // Ghép cả dòng trạng thái để lỗi (nếu có) hiện ngay trong báo cáo test
  await expect
    .poll(async () => `${await game2.getByTestId("player").textContent()} | ${await game2.getByTestId("status").textContent()}`)
    .toContain("e2e_player |");
  await game2.getByRole("button", { name: "Bắt đầu" }).click();
  for (let i = 0; i < 7; i++) await game2.getByRole("button", { name: "BẤM!" }).click();
  await expect(game2.getByTestId("result")).toContainText("Đã lưu 7 điểm", { timeout: 20_000 });
  await expect(game2.getByTestId("board")).toContainText("e2e_player – 7");

  // ── Lưu tiến trình theo tài khoản (saveState ở chế độ độc lập) ──
  const saved = await game2.evaluate(async () => {
    const G = (window as unknown as { GameHub: { saveState: (d: unknown) => Promise<unknown>; loadState: () => Promise<unknown> } }).GameHub;
    return { save: await G.saveState({ level: 4, ten: "tiếng Việt" }), load: await G.loadState() };
  });
  expect(saved).toEqual({ save: { saved: true, code: null }, load: { level: 4, ten: "tiếng Việt" } });
  // ── Sự kiện game (GameHub.track) ngoài hub + hub báo không có quảng cáo ──
  const tracked = await game2.evaluate(async () => {
    const G = (window as unknown as {
      GameHub: { track: (n: string, p?: unknown) => void; flush: () => Promise<{ sent: number }>; init: () => Promise<{ ads?: unknown }> };
    }).GameHub;
    G.track("e2e_level", { level: 3 });
    G.track("e2e_level", { level: 4, bad: { nested: true } });
    G.track("tên sai");
    return { flushed: await G.flush(), ads: (await G.init()).ads };
  });
  expect(tracked).toEqual({ flushed: { sent: 2 }, ads: { rewarded: false, interstitial: false } });
  const ev = (await page.evaluate(
    async (id) => (await fetch(`/api/v1/developer/games/${id}/analytics?days=7`)).json(),
    gameId,
  )) as { events: { name: string; total: number }[]; recent: { name: string; props: unknown; source: string }[] };
  expect(ev.events.find((e) => e.name === "e2e_level")?.total).toBe(2);
  expect(ev.recent[0]).toMatchObject({ name: "e2e_level", props: { level: 4 }, source: "api" });

  // Máy khác: đăng nhập cùng ví → đọc từ máy chủ
  const ctx3 = await browser.newContext({ locale: "vi-VN" });
  const game3 = await ctx3.newPage();
  await installWallet(game3, "player");
  await game3.goto(`${GAME_ORIGIN}/demo/index.html?key=${key}&api=${encodeURIComponent(HUB)}`);
  await game3.getByRole("button", { name: "Đăng nhập ví" }).click();
  await expect(game3.getByTestId("player")).toContainText("e2e_player");
  const other = await game3.evaluate(() =>
    (window as unknown as { GameHub: { loadState: () => Promise<unknown> } }).GameHub.loadState(),
  );
  expect(other).toEqual({ level: 4, ten: "tiếng Việt" });
  await ctx3.close();

  // ── Bảo mật ──
  const token = await game2.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith("gamehub:") && k.endsWith(":token")) return localStorage.getItem(k);
    }
    return null;
  });
  expect(token).toBeTruthy();
  const probe = (path: string, headers: Record<string, string>) =>
    game2.evaluate(
      async ({ url, headers }) => {
        const res = await fetch(url, { headers });
        return `${res.status} ${((await res.json()) as { error?: { code?: string } }).error?.code ?? "OK"}`;
      },
      { url: `${HUB}/api/p1${path}`, headers },
    );
  // Key sai
  expect(await probe("/project", { "x-gamehub-key": "pk_live_" + "x".repeat(32) })).toBe("401 INVALID_API_KEY");
  // Token người chơi chỉ dùng cho đúng project
  expect(await probe("/me", { "x-gamehub-key": key, authorization: `Bearer ${token}` })).toBe("200 OK");
  expect(await probe("/state", { "x-gamehub-key": key, authorization: `Bearer ${token}` })).toBe("200 OK");
  expect(await probe("/state", { "x-gamehub-key": key })).toBe("401 PLAYER_UNAUTHORIZED");
  // Domain chưa khai báo (gọi từ chính hub) → bị chặn
  const fromHub = await page.evaluate(async (k) => {
    const res = await fetch("/api/p1/project", { headers: { "x-gamehub-key": k } });
    return `${res.status} ${((await res.json()) as { error?: { code?: string } }).error?.code ?? "OK"}`;
  }, key);
  expect(fromHub).toBe("403 ORIGIN_NOT_ALLOWED");
  // Token người chơi KHÔNG dùng được làm phiên đăng nhập hub
  const hubCtx = await browser.newContext();
  await hubCtx.addCookies([{ name: "gh_session", value: token!, url: HUB }]);
  expect((await hubCtx.request.get(`${HUB}/api/v1/me`)).status()).toBe(401);
  await hubCtx.close();

  // ── Thu hồi key → game ngừng gọi được API ──
  await page.reload();
  await page.getByRole("button", { name: "Thu hồi" }).click();
  await page.getByRole("button", { name: "Xác nhận thu hồi" }).click();
  await expect(page.getByText("Đã thu hồi key.")).toBeVisible();
  await game2.reload();
  await expect(game2.getByTestId("status")).toHaveText("Lỗi: INVALID_API_KEY");
  await ctx.close();
});
