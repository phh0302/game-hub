import { handle, ok, readJson } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { requireRegisteredUser } from "@/modules/auth/session";
import { startSession } from "@/modules/scores/service";

/** Bắt đầu 1 lượt chơi → { sessionId } dùng để nộp điểm khi kết thúc. Body (tùy chọn): { challenge: mã thách đấu } */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const user = await requireRegisteredUser();
    await rateLimit(`session:${user.id}`, 30, 60_000);
    const { slug } = await params;
    const body = (await readJson(req, { optional: true })) as { challenge?: unknown } | null;
    return ok(await startSession(user.id, slug, { challenge: body?.challenge }), { status: 201 });
  });
}
