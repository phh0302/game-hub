import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";
import { displayName, toNumber } from "@/lib/format";
import { logEvent } from "@/modules/events/service";
import { getPlayableGame } from "@/modules/games/service";
import { readLeaderboardSettings } from "@/modules/games/settings";
import { getLeaderboardByKey } from "@/modules/scores/leaderboard";
import { primaryWallet, userWithIdentities } from "@/modules/users/dto";
import {
  beats,
  better,
  CHALLENGE_SCORE_MAX_AGE_MS,
  CHALLENGE_TTL_DAYS,
  cleanSeed,
  isChallengeCode,
  newChallengeCode,
} from "./rules";

const DAY = 86_400_000;
/** Thách đấu chỉ tính trên bảng chính của game */
const BOARD = "default";

export const challengeCreateSchema = z.object({
  /** Điểm vừa lưu (score.id trong kết quả nộp điểm); bỏ trống = điểm gần nhất của bạn trên bảng chính */
  scoreId: z.string().min(1).max(50).optional(),
  /** Seed của ván (game tự định nghĩa) để bạn bè chơi đúng màn đó */
  seed: z.union([z.string(), z.number()]).optional(),
});

const nameOf = (u: Parameters<typeof primaryWallet>[0]) => displayName({ id: u.id, username: u.username, walletAddress: primaryWallet(u) });

/**
 * Tạo thách đấu từ điểm đã lưu trên máy chủ (game không tự đặt được điểm cần vượt).
 * Điểm phải của chính người tạo, trên bảng chính, trong 1 giờ gần đây.
 */
export async function createChallenge(userId: string, slug: string, input: z.infer<typeof challengeCreateSchema>) {
  const game = await getPlayableGame(slug);
  const board = await getLeaderboardByKey(game.id, BOARD);
  const since = new Date(Date.now() - CHALLENGE_SCORE_MAX_AGE_MS);
  const score = await prisma.score.findFirst({
    where: { userId, gameId: game.id, leaderboardId: board.id, createdAt: { gte: since }, ...(input.scoreId ? { id: input.scoreId } : {}) },
    orderBy: { createdAt: "desc" },
  });
  if (!score) throw new ApiError(409, "NO_RECENT_SCORE", "Chưa có điểm nào vừa lưu để thách đấu – chơi xong 1 ván trước");
  const seed = input.seed === undefined ? null : cleanSeed(input.seed);
  if (input.seed !== undefined && seed === null) throw new ApiError(400, "VALIDATION_ERROR", "Seed không hợp lệ (≤ 64 ký tự)");

  for (let i = 0; i < 5; i++) {
    const code = newChallengeCode();
    try {
      const c = await prisma.challenge.create({
        data: {
          code,
          gameId: game.id,
          creatorId: userId,
          scoreId: score.id,
          target: score.value,
          order: board.order,
          seed,
          expiresAt: new Date(Date.now() + CHALLENGE_TTL_DAYS * DAY),
        },
      });
      await logEvent({ type: "challenge.create", userId, gameId: game.id, data: { code, target: toNumber(score.value) } });
      return getChallenge(c.code, userId);
    } catch (err) {
      if ((err as { code?: string }).code !== "P2002") throw err; // trùng mã → thử mã khác
    }
  }
  throw new ApiError(503, "CHALLENGE_CODE_BUSY", "Không tạo được mã thách đấu, thử lại");
}

/** Thông tin thách đấu + bảng điểm người nhận (top 20) + kết quả của người xem */
export async function getChallenge(code: string, viewerId: string | null) {
  const c = isChallengeCode(code)
    ? await prisma.challenge.findUnique({
        where: { code },
        include: {
          game: { select: { slug: true, settings: true } },
          creator: { include: userWithIdentities },
          entries: { include: { user: { include: userWithIdentities } }, orderBy: { updatedAt: "asc" }, take: 200 },
        },
      })
    : null;
  if (!c) throw new ApiError(404, "CHALLENGE_NOT_FOUND", "Không tìm thấy thách đấu");
  const board = await prisma.leaderboard.findUnique({ where: { gameId_key: { gameId: c.gameId, key: BOARD } } });
  const target = toNumber(c.target);
  const entries = c.entries
    .map((e) => ({ userId: e.userId, name: nameOf(e.user), best: toNumber(e.best), attempts: e.attempts }))
    .sort((a, b) => (c.order === "ASC" ? a.best - b.best : b.best - a.best));
  const mine = viewerId ? entries.find((e) => e.userId === viewerId) : undefined;
  return {
    code: c.code,
    game: c.game.slug,
    by: nameOf(c.creator),
    isMine: viewerId === c.creatorId,
    target,
    order: c.order,
    format: (board && readLeaderboardSettings(board.settings).format) || "number",
    seed: c.seed,
    expiresAt: c.expiresAt.toISOString(),
    expired: c.expiresAt <= new Date(),
    taken: entries.length,
    beatenBy: entries.filter((e) => beats(e.best, target, c.order)).length,
    entries: entries.slice(0, 20).map(({ name, best, attempts }) => ({ name, best, attempts, beaten: beats(best, target, c.order) })),
    me: mine ? { best: mine.best, attempts: mine.attempts, beaten: beats(mine.best, target, c.order) } : null,
  };
}

/** Lượt chơi mở từ link thách đấu: kiểm tra mã → id để gắn vào lượt chơi (null = không hợp lệ, vẫn cho chơi thường) */
export async function challengeForSession(code: unknown, gameId: string, userId: string): Promise<string | null> {
  if (!isChallengeCode(code)) return null;
  const c = await prisma.challenge.findUnique({ where: { code }, select: { id: true, gameId: true, creatorId: true, expiresAt: true } });
  if (!c || c.gameId !== gameId || c.expiresAt <= new Date() || c.creatorId === userId) return null;
  return c.id;
}

/** Sau khi lưu điểm trên bảng chính: ghi điểm tốt nhất của người nhận thách đấu → kết quả trả cho hub / game */
export async function recordChallengeScore(challengeId: string, userId: string, value: number, boardKey: string) {
  if (boardKey !== BOARD) return null;
  const c = await prisma.challenge.findUnique({ where: { id: challengeId }, include: { creator: { include: userWithIdentities } } });
  if (!c || c.expiresAt <= new Date() || c.creatorId === userId) return null;
  const prev = await prisma.challengeEntry.findUnique({ where: { challengeId_userId: { challengeId, userId } } });
  const best = prev ? better(toNumber(prev.best), value, c.order) : value;
  await prisma.challengeEntry.upsert({
    where: { challengeId_userId: { challengeId, userId } },
    create: { challengeId, userId, best: BigInt(best) },
    update: { best: BigInt(best), attempts: { increment: 1 } },
  });
  const target = toNumber(c.target);
  const beaten = beats(value, target, c.order);
  if (beaten && !(prev && beats(toNumber(prev.best), target, c.order))) {
    await logEvent({ type: "challenge.beaten", userId, gameId: c.gameId, data: { code: c.code, value, target } });
  }
  return { code: c.code, by: nameOf(c.creator), target, beaten, best, bestBeaten: beats(best, target, c.order) };
}
