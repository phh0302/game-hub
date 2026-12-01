import { handle, ok } from "@/lib/api";
import { getCurrentUser } from "@/modules/auth/session";
import { getChallenge } from "@/modules/challenges/service";

/** Thông tin thách đấu (công khai) + kết quả của người đang xem nếu đã đăng nhập */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  return handle(async () => {
    const { code } = await params;
    const user = await getCurrentUser();
    return ok(await getChallenge(code.toUpperCase(), user?.id ?? null));
  });
}
