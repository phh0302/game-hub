import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";
import { toNumber } from "@/lib/format";
import { logEvent } from "@/modules/events/service";
import { getPlayableGame } from "@/modules/games/service";
import { readLeaderboardSettings, type GameSettings } from "@/modules/games/settings";
import { boardKeySchema, getLeaderboardByKey, getUserRank, isBoardOpen } from "./leaderboard";
import { checkScore, type ScoreRuleError } from "./rules";
import { assertNotBanned } from "@/modules/platform/bans";
import { trackUsage } from "@/modules/platform/usage";
import { enqueueWebhook } from "@/modules/platform/webhooks";
import { admitPlayer, assertCanSaveScore, planForGame, recordScore } from "@/modules/platform/quota";
import { watchRejected } from "./reject-watch";
import { challengeForSession, recordChallengeScore } from "@/modules/challenges/service";

const REJECT_STATUS: Record<ScoreRuleError, number> = {
  SESSION_EXPIRED: 410,
  PLAY_TOO_SHORT: 400,
  SCORE_INVALID: 400,
  SCORE_TOO_FAST: 400,
};

const REJECT_MESSAGE: Record<ScoreRuleError, string> = {
  SESSION_EXPIRED: "Lượt chơi đã quá hạn",
  PLAY_TOO_SHORT: "Thời gian chơi quá ngắn, điểm không hợp lệ",
  SCORE_INVALID: "Điểm nằm ngoài mức cho phép",
  SCORE_TOO_FAST: "Tốc độ ghi điểm bất thường, điểm không hợp lệ",
};

export const submitScoreSchema = z.object({
  sessionId: z.string().min(1).max(50),
  score: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  /** Bảng xếp hạng nhận điểm, mặc định "default" */
  leaderboard: boardKeySchema,
});

/** Game tối thiểu cần để mở lượt / nộp điểm (game trên hub hoặc project của Client API) */
export type ScoringGame = {
  id: string;
  currentVersionId: string | null;
  currentVersion?: { version: string } | null;
  parsedSettings: GameSettings;
};

/** Bắt đầu 1 lượt chơi – gắn với phiên bản game đang chạy */
export async function startSession(userId: string, slug: string, options: { challenge?: unknown } = {}) {
  return startSessionForGame(userId, await getPlayableGame(slug), "hub", options);
}

export async function startSessionForGame(
  userId: string,
  game: ScoringGame,
  source: "hub" | "api" = "hub",
  options: { challenge?: unknown } = {},
) {
  await assertNotBanned(game.id, userId);
  // Mở từ link thách đấu (?challenge=) → gắn vào lượt chơi; mã sai / hết hạn thì chơi thường
  const challengeId = options.challenge === undefined ? null : await challengeForSession(options.challenge, game.id, userId);
  const session = await prisma.gameSession.create({
    data: { userId, gameId: game.id, gameVersionId: game.currentVersionId, ...(challengeId ? { metadata: { challengeId } } : {}) },
  });
  await logEvent({
    type: "session.start",
    userId,
    gameId: game.id,
    data: { sessionId: session.id, version: game.currentVersion?.version ?? null, source },
  });
  await trackUsage(game.id, "sessions");
  // Platform API: tính người chơi hoạt động của tháng (vượt hạn mức vẫn cho chơi, chỉ chặn lưu điểm)
  if (source === "api") await admitPlayer(await planForGame(game.id), userId, game.id);
  return { sessionId: session.id, startedAt: session.startedAt, challenge: challengeId ? true : undefined };
}

/**
 * Nộp điểm cho 1 lượt chơi.
 * Kiểm tra: lượt chơi thuộc đúng user + game, chưa nộp, thời gian chơi hợp lý,
 * bảng xếp hạng đang mở, điểm nằm trong giới hạn cho phép.
 */
export async function submitScore(userId: string, slug: string, input: z.infer<typeof submitScoreSchema>) {
  return submitScoreForGame(userId, await getPlayableGame(slug), input);
}

/**
 * `via`: "client" = trình duyệt (hub / SDK), "server" = máy chủ của game qua Server API (secret key).
 * Game bật chế độ "máy chủ xác nhận" (scoreSubmission = "server") chỉ nhận điểm từ máy chủ.
 */
export async function submitScoreForGame(
  userId: string,
  game: ScoringGame,
  input: z.infer<typeof submitScoreSchema>,
  options: { via?: "client" | "server"; channel?: "hub" | "api" } = {},
) {
  const via = options.via ?? "client";
  if (via === "client" && game.parsedSettings.scoreSubmission === "server") {
    throw new ApiError(403, "SERVER_SCORING_ONLY", "Game này chỉ nhận điểm do máy chủ của game gửi");
  }
  await assertNotBanned(game.id, userId);
  // Hạn mức gói chỉ áp cho Platform API (game ngoài hub)
  const plan = options.channel === "api" ? await planForGame(game.id) : null;
  if (plan) await assertCanSaveScore(plan, userId, game.id);
  const board = await getLeaderboardByKey(game.id, input.leaderboard);
  const now = new Date();

  if (!isBoardOpen(board, now)) {
    throw new ApiError(409, "LEADERBOARD_CLOSED", "Bảng xếp hạng không nhận điểm vào lúc này");
  }

  const session = await prisma.gameSession.findUnique({ where: { id: input.sessionId } });
  if (!session || session.userId !== userId || session.gameId !== game.id) {
    throw new ApiError(404, "SESSION_NOT_FOUND", "Không tìm thấy lượt chơi");
  }
  if (session.endedAt) {
    throw new ApiError(409, "SESSION_ENDED", "Lượt chơi này đã nộp điểm");
  }

  const durationSeconds = Math.floor((now.getTime() - session.startedAt.getTime()) / 1000);
  const limits = readLeaderboardSettings(board.settings);
  const rejected = checkScore(
    { score: input.score, durationSeconds },
    { ...game.parsedSettings, ...limits },
  );
  if (rejected) {
    // Ván bị từ chối là kết thúc luôn (không cho nộp lại cùng lượt chơi),
    // và ghi nhật ký để admin theo dõi gian lận / chỉnh ngưỡng cho hợp lý
    await prisma.gameSession.updateMany({ where: { id: session.id, endedAt: null }, data: { endedAt: now } });
    await logEvent({
      type: "score.rejected",
      userId,
      gameId: game.id,
      data: { sessionId: session.id, leaderboard: board.key, reason: rejected, value: input.score, durationSeconds, via },
    });
    await trackUsage(game.id, "rejected");
    await watchRejected(game, rejected);
    throw new ApiError(REJECT_STATUS[rejected], rejected, REJECT_MESSAGE[rejected]);
  }

  const previous = await prisma.score.aggregate({
    where: { userId, leaderboardId: board.id },
    _max: { value: true },
    _min: { value: true },
  });
  const previousBest = board.order === "ASC" ? previous._min.value : previous._max.value;

  // Giải đấu đang diễn ra "ăn theo" bảng này (settings.mirrorOf = key bảng) → điểm cũng được ghi vào đó,
  // nếu hợp lệ theo luật riêng của giải
  const mirrors = (
    await prisma.leaderboard.findMany({
      where: { gameId: game.id, deletedAt: null, settings: { path: ["mirrorOf"], equals: board.key } },
    })
  ).filter(
    (m) =>
      isBoardOpen(m, now) &&
      !checkScore({ score: input.score, durationSeconds }, { ...game.parsedSettings, ...readLeaderboardSettings(m.settings) }),
  );

  // Khóa lượt chơi (chỉ thành công 1 lần) rồi mới ghi điểm – chống nộp trùng khi gửi song song
  const score = await prisma.$transaction(async (tx) => {
    const closed = await tx.gameSession.updateMany({
      where: { id: session.id, endedAt: null },
      data: { endedAt: now },
    });
    if (closed.count !== 1) throw new ApiError(409, "SESSION_ENDED", "Lượt chơi này đã nộp điểm");

    const created = await tx.score.create({
      data: {
        userId,
        gameId: game.id,
        leaderboardId: board.id,
        sessionId: session.id,
        value: BigInt(input.score),
        durationSeconds,
      },
    });
    if (mirrors.length) {
      await tx.score.createMany({
        data: mirrors.map((m) => ({
          userId,
          gameId: game.id,
          leaderboardId: m.id,
          sessionId: session.id,
          value: BigInt(input.score),
          durationSeconds,
        })),
        skipDuplicates: true,
      });
    }
    return created;
  });

  const value = toNumber(score.value);
  const isNewBest =
    previousBest === null ||
    (board.order === "ASC" ? value < toNumber(previousBest) : value > toNumber(previousBest));

  await logEvent({
    type: "score.submit",
    userId,
    gameId: game.id,
    data: { sessionId: session.id, leaderboard: board.key, value, durationSeconds, mirrors: mirrors.map((m) => m.key), via },
  });
  await trackUsage(game.id, "scores");
  if (plan) await recordScore(plan, game.id);

  await enqueueWebhook(game.id, "score.submitted", {
    scoreId: score.id,
    sessionId: session.id,
    playerId: userId,
    leaderboard: board.key,
    value,
    durationSeconds,
    isNewBest,
    tournaments: mirrors.map((m) => m.key),
    via,
  });

  const ranking = await getUserRank(board, userId, "all");
  // Hạng trong các giải đấu vừa nhận điểm (hub hiện thêm "Giải …: hạng #N")
  const tournaments = await Promise.all(
    mirrors.map(async (m) => ({ key: m.key, rank: (await getUserRank(m, userId, "all"))?.rank ?? null })),
  );
  const challengeId = (session.metadata as { challengeId?: unknown } | null)?.challengeId;
  const challenge = typeof challengeId === "string" ? await recordChallengeScore(challengeId, userId, value, board.key) : null;
  return {
    challenge,
    score: { id: score.id, value, durationSeconds, leaderboard: board.key },
    format: limits.format ?? "number",
    isNewBest,
    best: ranking?.score ?? value,
    rank: ranking?.rank ?? null,
    tournaments,
  };
}
