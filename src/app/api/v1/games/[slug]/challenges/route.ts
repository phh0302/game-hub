import { handle, ok, readJson } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { requireRegisteredUser } from "@/modules/auth/session";
import { challengeCreateSchema, createChallenge } from "@/modules/challenges/service";

/**
 * Tạo thách đấu điểm từ điểm vừa lưu. Body: { scoreId?, seed? }
 * → { code, target, seed, expiresAt, … } – hub ghép link /games/:slug?challenge=CODE để chia sẻ.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const user = await requireRegisteredUser();
    await rateLimit(`challenge:${user.id}`, 20, 60 * 60_000);
    const { slug } = await params;
    const input = challengeCreateSchema.parse(await readJson(req, { optional: true }));
    return ok(await createChallenge(user.id, slug, input), { status: 201 });
  });
}
