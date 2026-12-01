import { handle, ok } from "@/lib/api";
import { requireRegisteredUser } from "@/modules/auth/session";
import { acceptPlatformTerms } from "@/modules/developer/service";

/** Chủ studio đồng ý Điều khoản Platform API phiên bản hiện tại (cần trước khi tạo key) */
export async function POST() {
  return handle(async () => {
    const user = await requireRegisteredUser();
    return ok({ studio: await acceptPlatformTerms(user.id) });
  });
}
