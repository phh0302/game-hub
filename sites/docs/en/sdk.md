# Game Hub SDK

The SDK is a small JavaScript file that lets your game talk to the hub: receive the language and player info, and report the start and end of each run so scores get saved.

## Include the SDK

```html
<script src="https://play.monlabs.fun/sdk/v3/gamehub-sdk.js"></script>
```

Use the **full URL** as above – your build is served from a different domain than the hub. The SDK creates a global `window.GameHub`.

### SDK versions {#phien-ban}

| URL | Use it when |
| --- | --- |
| `/sdk/v3/gamehub-sdk.js` | **Recommended.** Pinned to major v3: only bug fixes and additive features, never breaking changes |
| `/sdk/v2/…`, `/sdk/v1/…` | Older games that want to keep exactly the behaviour they were tested with (frozen, no updates) |
| `/sdk/gamehub-sdk.js` | Always the latest major – it will move to v4 when that ships. Only for experiments |

Breaking changes only ship in a **new major** (`/sdk/v4/`), with a migration guide in the [SDK changelog](/en/changelog). Games on `/sdk/v3/` are unaffected. `GameHub.version` tells you which version is running.

## Functions

| Function | When to call | Result |
| --- | --- | --- |
| `GameHub.init()` | Once, when the game has loaded | `Promise<{ locale, player, canSubmitScore, standalone }>` |
| `GameHub.gameStart()` | A new run starts – best called on the player's **first input** | The hub starts timing the run |
| `GameHub.gameOver(score, { leaderboard })` | The run ends | The hub submits the score to leaderboard `leaderboard` (default `"default"`) → `Promise<result>` (same as [`scoreResult`](#du-lieu-scoreresult)) |
| `GameHub.saveState(data)` | Save progress (levels, items, settings) | `Promise<{ saved, code }>` – see [Saving progress](#luu-tien-trinh) |
| `GameHub.loadState()` | When the game loads | `Promise<data \| null>` |
| `GameHub.track(name, props?)` | Record an event (level cleared, item bought, ad watched…) | Batched and sent after 5 seconds – see [Game events](#su-kien-game) |
| `GameHub.flush()` | Send pending events now | `Promise<{ sent }>` |
| `GameHub.showRewardedAd()` | The player chooses to watch an ad for a reward | `Promise<{ shown, rewarded, reason? }>` – **only reward when `rewarded === true`** |
| `GameHub.showInterstitialAd()` | Between levels | `Promise<{ shown }>` |
| `GameHub.share({ text?, score? })` | The player taps "Share score" / "Share" | `Promise<{ shared, method, reason? }>` – see [Share & invite](#share) |
| `GameHub.invite({ text? })` | The player taps "Invite" | `Promise<{ shared, method, reason? }>` |
| `GameHub.challenge({ seed?, text? })` | After a saved `gameOver()`, when the player taps "Challenge" | `Promise<{ shared, method, code?, reason? }>` – see [Score challenges](#challenge) |
| `GameHub.on(event, callback)` | Listen to the hub | See [Events](#su-kien) |

### The score sent by `gameOver(score)` {#diem-gui-len}

The SDK normalises the score before sending: `Math.max(0, Math.floor(Number(score) || 0))` – rounded down, negatives become 0. If `score` is **not a number** (`NaN`, `undefined`, `"abc"`…) the SDK logs a console warning and **submits 0** instead of failing – so `SCORE_INVALID` almost only appears when the score is outside the board's allowed range. Make sure your score variable is always a number.

### `gameOver()` result {#ket-qua-gameover}

Since **SDK v3**, `gameOver()` returns a `Promise` of the result in every mode (on the hub, in Playtest, opened directly, [outside the hub](/en/ngoai-hub)) and also emits `scoreResult`. The recommended way is to handle the **event** – it works with every hub version:

```js
GameHub.on("scoreResult", (r) => showResult(r.message, r.saved));
GameHub.gameOver(score);              // no need to await
// or: const r = await GameHub.gameOver(score);
```

No reply from the hub within 20 seconds → `{ saved: false, code: "TIMEOUT" }`. Opened directly (outside the hub) → `code: "STANDALONE"`.

### `init` data

```js
{
  protocolVersion: 1,
  standalone: false,      // true when the game is opened directly, not through the hub
  locale: "en",           // "vi" | "en"
  player: { displayName: "ha_pham" } | null,
  canSubmitScore: true,   // false = the player hasn't connected a wallet, scores won't be saved
  ads: { rewarded: false, interstitial: false }, // which ads are available – false: hide "watch an ad" buttons
  social: { share: true, invite: true },        // share sheet / invites available – false: hide the buttons
  invites: { count: 3, viaGame: 1, invitedBy: "minh" } | null // friends invited (total / via this game), who invited this player; null = no wallet
}
```

`init()` waits up to **3 seconds** for the hub; after that it returns `standalone: true`. The hub can still send `INIT` later (slow device, slow network) through the `init` event – so **always register `GameHub.on("init", …)`** with the same handler.

When `canSubmitScore` is `false`, show a small hint such as *"Connect your wallet on Game Hub to save your score"* – the game still plays normally.

## Events {#su-kien}

| Event | When |
| --- | --- |
| `init` | Sent again when the player connects a wallet or switches language while on the game page – update your text and the save hint |
| `scoreResult` | After `gameOver()`: the result of saving the score |
| `pause` / `resume` | The hub asks the game to pause / continue (for interstitial ads) |

### `scoreResult` data {#du-lieu-scoreresult}

```js
{
  saved: true,              // false = the score was NOT recorded
  code: null,               // when saved = false: an error code, see the Leaderboards page
  message: "New best: 1,696 points! You're rank #3",  // already in the player's language
  score: 1696, best: 1696, rank: 3, isNewBest: true    // only when saved = true; score is a NUMBER
}
```

::: tip Always show `message` to the player
Especially when `saved: false` – don't let players think their score was saved. Error codes are listed in [Leaderboards & anti-cheat](/en/bang-xep-hang#ma-loi).
:::

## Saving progress {#luu-tien-trinh}

On the hub the game runs in an isolated frame, so **`localStorage` / IndexedDB / cookies always fail** ([why](/en/moi-truong#luu-du-lieu)). Use these two SDK functions:

```js
// When the game loads
const save = (await GameHub.loadState()) ?? { level: 1, coins: 0, sound: true };

// When progress changes (level cleared, item bought, setting changed)
save.level = 2;
const r = await GameHub.saveState(save);   // { saved: true, code: null }
```

- `data` is any JSON value (object, array, number, string), up to **64KB** (UTF-8) after `JSON.stringify`. Each save **overwrites** the previous one.
- **Players with a connected wallet:** the hub stores it **per account** on the server (plus a copy in the browser) → it follows them to other devices and browsers. Progress made **before connecting a wallet** on that device is moved to the account on the first `loadState()` after connecting (if the account has no save for that game yet).
- **Guests (no wallet):** stored in the browser, one slot per game; clearing browser data removes it.
- If two devices save, the **last save wins** – merge in your game before calling `saveState()` if you need to.
- The **Playtest** page uses a separate slot per build, so it never overwrites real progress.
- [Outside the hub](/en/ngoai-hub) (standalone mode): players who called `login()` (wallet or guest) → stored **per account** like on the hub (`GET/POST /api/p1/state`); not logged in → the page's `localStorage`, moved to the account on the first `loadState()` after login.
- Opened directly (no hub, no `projectKey`): the page's `localStorage`.

| `code` when `saved: false` | Meaning |
| --- | --- |
| `STATE_TOO_LARGE` | Data > 64KB |
| `STATE_INVALID` | Can't be converted to JSON (e.g. circular references) |
| `STORAGE_UNAVAILABLE` | The browser blocks storage (strict private mode, quota full) |
| `SYNC_FAILED` | Comes with `saved: true`: saved in the browser but not yet on the server (offline) – the next save syncs |
| `TIMEOUT` | The hub didn't reply within 5 seconds |

## Game events (track) {#su-kien-game}

Count what players do in your game – no separate analytics library needed (Google Analytics, Amplitude… rely on cookies / localStorage and **don't work** inside the hub's isolated frame).

```js
GameHub.track("level_complete", { level: 3, mode: "normal" });
GameHub.track("revive_offer_shown");
GameHub.track("ad_rewarded");
```

- **Name:** letters, digits and `_ . : -`, up to 64 characters (e.g. `level_complete`, `shop:buy`). Invalid names → console warning, ignored.
- **props** (optional): up to 10 keys; values are strings (≤ 100 characters), numbers or `true`/`false`. Other types are dropped.
- The SDK batches events and sends them **after 5 seconds / every 20 events / when the page closes**; `GameHub.flush()` sends right away.
- See them on **Developer → your game → Game events**: totals per day (UTC), totals per name over 7 / 30 days, and the 50 most recent events with props to check your integration. Kept 95 days.
- Works on the hub and [outside the hub](/en/ngoai-hub). **Playtest** only shows them in the SDK log (not counted). Opened directly: printed to the console only.
- Don't put personal data (email, phone, wallet address) in props.
- Abuse limits: 200 distinct event names and 200,000 events per game per day.

## Quick testing with the Sandbox {#sandbox}

No need to upload after every change: run the game locally (`npm run dev`), open
[play.monlabs.fun/developer/sandbox](https://play.monlabs.fun/developer/sandbox), paste its address (e.g. `http://localhost:5173`) and click **Open**.

- The game runs in a frame **identical to the hub** (sandboxed iframe, origin `null` – `localStorage` / CORS issues show up immediately).
- A mock hub implements the whole SDK: scores (`SCORE_RESULT`), saved progress, `track`, share / invite, rewarded / interstitial ads (3-second countdown with a skip button), `PAUSE` / `RESUME`, **turn-based rooms** (you play the virtual players in the other seats).
- Toggle logged in, can save scores, ads, sharing, language, friends invited – changes resend `init` like the real hub.
- Every message is logged, with warnings for common integration mistakes (`gameOver()` without `gameStart()`, non-integer scores, dropped events…).
- No login needed, nothing is written to the server. Chrome / Firefox allow embedding `http://localhost` in an https page; Safari doesn't.

## Share & invite {#share}

Added 2026-11-23, available in `/sdk/v3/`.

```js
shareBtn.onclick = () => GameHub.share({ score: lastScore, text: `I scored ${lastScore} – can you beat it?` });
inviteBtn.onclick = () => GameHub.invite();
GameHub.on("init", (hub) => { shareBtn.hidden = !hub.social.share; inviteBtn.hidden = !hub.social.invite; });
```

- **On the hub:** opens the hub's share sheet over the game (visible in fullscreen too): copy link, Facebook, X, Telegram and "Share via…" (native share on phones). The link is the game page with the player's **invite code** (`?ref=…`); with `score` it adds `?score=` so the preview image shows *"I scored X"*.
- **Invites:** friends who **connect a wallet for the first time** through the link (within 30 days) count for the inviter. The count is in `init.invites` – games can reward it (e.g. unlock a skin at 3 invites).
- **Result:** `{ shared: true, method: "copy" | "native" | "facebook" | "x" | "telegram" }` once shared/copied; closing the sheet → `shared: false`. `reason: "UNSUPPORTED"` = older hub or the browser can't share.
- **Outside the hub** (file opened directly, [own domain](/en/ngoai-hub)): uses the device's share sheet, else copies the current page link; invites are not counted yet.
- Call it from a **player action** (button tap) – browsers block automatic sharing/copying. `text` is limited to 200 characters.

Protocol: the game sends `SHARE { requestId, text?, score? }` / `INVITE { requestId, text? }`, the hub replies `SHARE_RESULT { requestId, shared, method }` when the sheet closes.

## Score challenges {#challenge}

A player sends a challenge link to friends: they play **the same level** (same `seed`) and must beat the score. The score to beat comes from the **score saved on the server** for the run just played – the game can't set it.

```js
// The run uses a seed to generate the level (random, or the challenge's seed when opened from a link)
const hub = await GameHub.init();
const seed = hub.challenge?.seed ?? String(Math.floor(Math.random() * 1e9));
startLevel(seed);
if (hub.challenge) showBanner(`${hub.challenge.by} challenges you to beat ${hub.challenge.target}`);

// Game over
const result = await GameHub.gameOver(score);
if (result.challenge) showText(result.challenge.beaten ? "You beat it!" : `Not past ${result.challenge.target} yet`);

// "Challenge friends" button (once the score is saved)
challengeButton.onclick = () => GameHub.challenge({ seed });
```

- `init.challenges` is `true` when the hub supports this; `init.challenge` is `{ code, by, target, order, format, seed, expiresAt, expired }` when the page was opened from a `?challenge=CODE` link (`null` when the creator opens their own link).
- Call `challenge()` **after** a `gameOver()` whose score was saved (within 1 hour), from a player action. Failures return `reason`: `LOGIN_REQUIRED` (no wallet), `NO_RECENT_SCORE` (no recently saved score), `UNSUPPORTED` (outside the hub / old hub), `TIMEOUT`.
- `seed`: a string or number up to 64 characters, defined by your game. Challenges work without a seed, but friends will get a different level.
- Runs started from a challenge link: the `gameOver()` result also has `challenge: { code, by, target, beaten, best }` (`best` = that player's best in this challenge). Only the main leaderboard (`"default"`) counts, in the board's direction (time boards: lower wins).
- Challenges stay open for **7 days**; after that the link still opens the game but no longer counts. The hub also shows a **Challenge** button next to Share (without a seed) for every game.
- Test locally: in the [Sandbox](#sandbox) turn on **Open via challenge link** (set the seed and score to beat); `challenge()` opens a simulated share sheet.

## Turn-based rooms {#rooms}

Added 2026-11-26, available in `/sdk/v3/`. For turn-based games (board, card, quiz, challenges): the hub's server keeps the room,
the hub polls every ~1.5 s and notifies the game – **no server of your own, no WebSocket**. Hub only; players must connect a wallet.

```js
const room = await GameHub.rooms.create({ maxPlayers: 2, turnSeconds: 30, state: { board: Array(9).fill(null) } });
GameHub.rooms.invite();                        // invite link with ?room=CODE
GameHub.on("init", (hub) => hub.roomCode && GameHub.rooms.join(hub.roomCode));
GameHub.on("room", (room) => render(room));    // joins / leaves, start, moves, turn timeouts, finish
await GameHub.rooms.start();                   // host, ≥ 2 players
await GameHub.rooms.move({ cell: 4 }, { state: { board }, finish: winner !== null ? { winnerSeat: winner } : undefined });
```

| `room` field | |
|---|---|
| `code`, `status` | 6-character code; `WAITING` → `PLAYING` → `FINISHED` |
| `players[]` | `{ seat, name, host, left }` – seat 0 is the host |
| `mySeat`, `myTurn`, `isHost`, `turnSeat`, `turnDeadline` | Current turn (after `turnSeconds` the turn passes automatically) |
| `state` | Shared state defined by the game (JSON ≤ 32KB), sent with `move()` |
| `moves[]` | New moves `{ seq, seat, data }` (JSON ≤ 8KB each) |
| `result` | When finished: `{ reason: "finished" | "abandoned" | "host_left" | "expired", winnerSeat, scores }` |

- `move(data, { next })`: `"next"` (default) passes the turn round-robin, `"same"` moves again, or a seat number.
- Errors carry `err.code`: `LOGIN_REQUIRED`, `ROOM_FULL`, `ROOM_STARTED`, `NOT_YOUR_TURN`, `ROOM_CHANGED` (someone else just moved – wait for the new `room`, then retry).
- The hub **does not enforce game rules** – validate moves and winners in the game. If a player leaves mid-game and one remains, the room ends (`abandoned`).
- Rooms expire after 2 hours of inactivity. Test locally in the [Sandbox](#sandbox): rooms are simulated in the browser and you play the **virtual players** (join, take their turns, leave, host) and can open the game as if a friend tapped the invite link (`init.roomCode`).
- Sample: the 3×3 tic-tac-toe game in the repo (`public/uploads/games/rooms-demo`).

## Ads

The hub uses **Google H5 Games Ads** – games **don't** embed ad code themselves (builds with their own ad code get a warning when scanned). The game calls the SDK; the hub shows the ad and reports back:

- `init.ads.rewarded` / `init.ads.interstitial` are `true` when the hub has ads enabled and the browser isn't blocking them. **Hide "watch an ad for a reward" buttons when `false`.**
- `showRewardedAd()` → `{ shown, rewarded, reason? }`: **only reward when `rewarded === true`** (watched to the end). Closed early → `reason: "SKIPPED"`. No ad right now → `shown: false` with `reason` `NO_FILL`, `FREQUENCY_CAPPED`, `BLOCKED` (ad blocker), `TIMEOUT` or `NO_ADS`.
- Call `showInterstitialAd()` at natural breaks (after game over, between levels). Google caps the frequency (by default at most one every 2 minutes), so calling it every level is safe – most calls return `FREQUENCY_CAPPED`.
- While an ad is on screen the hub sends `pause` then `resume` – mute and stop the game loop.
- The hub counts ad views per game (`hub.ad.<kind>.<status>` under Events on the Developer page) – games can't send names starting with `hub.`.
- Make sure the game plays normally without ads.

If the hub doesn't reply (e.g. the game is embedded in another page), both ad functions wait up to **60 seconds** before returning `{ shown: false, rewarded: false, reason: "TIMEOUT" }` – don't lock the UI while waiting. Opened directly, they return immediately with `reason: "STANDALONE"`.

## Full example

```html
<script src="https://play.monlabs.fun/sdk/v3/gamehub-sdk.js"></script>
<script>
  let score = 0;
  let playing = false;
  const note = document.getElementById("save-note");
  const result = document.getElementById("result");

  function applyHub(hub) {
    document.documentElement.lang = hub.locale;
    note.hidden = hub.standalone || hub.canSubmitScore;
  }

  GameHub.init().then(applyHub);
  GameHub.on("init", applyHub); // signed in / switched language mid-game
  GameHub.on("scoreResult", (r) => {
    result.textContent = r.message;
    result.className = r.saved ? "ok" : "error";
  });
  GameHub.on("pause", () => pauseGame());
  GameHub.on("resume", () => resumeGame()); // always handle pause / resume as a pair

  function onFirstInput() {
    if (!playing) {
      playing = true;
      score = 0;
      GameHub.gameStart();
    }
  }

  function onGameOver() {
    playing = false;
    GameHub.gameOver(score);
  }
</script>
```

## Test before submitting for review {#thu-truoc-khi-gui-duyet}

After uploading, click **Test play** on the version: the game runs exactly as on the hub (scores aren't saved) with an **SDK log** showing every message the game sends. The **SDK integration check** must show all 3 ✓ before review: the game calls `GameHub.init()`, calls `gameStart()` when a run starts, and calls `gameOver(score)` when it ends.
