# Lịch sử SDK

Mỗi **bản chính** có đường dẫn riêng (`/sdk/v1/`, `/sdk/v2/`, `/sdk/v3/`) – xem [Phiên bản SDK](/sdk#phien-ban). Trong cùng một bản chính chỉ có sửa lỗi và tính năng **thêm vào**; thay đổi phá vỡ tương thích luôn ra bản chính mới.

## v3 – 18/11/2026 {#v3}

`https://play.monlabs.fun/sdk/v3/gamehub-sdk.js`

- **Mới:** `GameHub.saveState(data)` / `GameHub.loadState()` – người chơi đã kết nối ví được lưu theo tài khoản (đồng bộ giữa thiết bị, từ 18/11/2026) – lưu tiến trình khi chạy trên hub, nơi `localStorage` / IndexedDB luôn lỗi ([Lưu tiến trình](/sdk#luu-tien-trinh)). Giao thức thêm tin `STATE_SAVE`, `STATE_LOAD`, `STATE_RESULT`.
- **Đổi:** chế độ hub, `gameOver()` trả về `Promise` kết quả (trước đây `undefined`) – giống chế độ độc lập; hub không trả lời sau 20 giây → `code: "TIMEOUT"`. Mở file trực tiếp → `code: "STANDALONE"` và phát `scoreResult`.
- **Đổi:** `gameOver(score)` với `score` không phải số → in cảnh báo trong console (vẫn nộp 0 như cũ).
- Hub: lỗi mạng khi nộp điểm trả `code: "NETWORK"` (trước đây `UNKNOWN`).
- 20/11/2026: **`GameHub.track(name, props)`** + `GameHub.flush()` – đếm sự kiện game, xem ở trang Developer ([Sự kiện game](/sdk#su-kien-game)); dữ liệu `init` có `ads` cho biết loại quảng cáo đang có.
- 20/11/2026: chế độ độc lập – `saveState()` / `loadState()` lưu theo tài khoản khi người chơi đã `login()` (API `/api/p1/state`), chung dữ liệu với bản trên hub.
- 23/11/2026: **`GameHub.share()` / `GameHub.invite()`** – bảng chia sẻ của hub, link mời tính bạn bè cho người chơi; `init` có `social` và `invites` ([Chia sẻ & mời bạn](/sdk#chia-se)). Giao thức thêm `SHARE`, `INVITE`, `SHARE_RESULT`.
- 26/11/2026: **`GameHub.rooms`** – phòng chơi nhiều người theo lượt (tạo / vào bằng mã / mời bằng link, bắt đầu, gửi nước đi, hết giờ lượt), sự kiện `room`, `init.rooms` + `init.roomCode` ([Phòng chơi theo lượt](/sdk#phong)). Giao thức thêm `ROOM`, `ROOM_RESULT`, `ROOM_UPDATE`.
- 01/12/2026: **`GameHub.challenge({ seed })`** – thách đấu điểm: bạn bè chơi cùng seed và phải vượt điểm đã lưu; `init.challenges` + `init.challenge`, kết quả `gameOver()` có `challenge` ([Thách đấu điểm](/sdk#thach-dau)). Giao thức thêm `CHALLENGE` (trả lời bằng `SHARE_RESULT` kèm `code`). Gói npm `@monlabs/sdk` 3.4.0.

Chuyển từ v2: không bắt buộc sửa gì – code không dùng giá trị trả về của `gameOver()` chạy y như cũ. Game đang lưu bằng `localStorage` nên chuyển sang `saveState()`.

## v2 – 13/11/2026 {#v2}

`https://play.monlabs.fun/sdk/v2/gamehub-sdk.js`

- **Mới:** chế độ độc lập (Platform API) – `init({ projectKey })`, `login()`, `login({ guest: true })`, `logout()`, `me()`, `leaderboard()`, `leaderboards()`; `gameStart()` trả `sessionId`; `gameOver()` trả `Promise` kết quả ([Dùng ngoài Game Hub](/ngoai-hub)).
- Huy hiệu "Powered by Monlabs" ở gói Free; thông báo hạn mức (`QUOTA_*`) và chặn IP (`IP_BLOCKED`).
- Chế độ hub giữ nguyên như v1.

## v1 – 05/11/2026 {#v1}

`https://play.monlabs.fun/sdk/v1/gamehub-sdk.js`

- Chế độ hub: `init()`, `gameStart()`, `gameOver(score, { leaderboard })`, `showRewardedAd()`, `showInterstitialAd()`, sự kiện `init` / `scoreResult` / `pause` / `resume`.
