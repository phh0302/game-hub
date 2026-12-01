// Luật thách đấu điểm – hàm thuần (unit test được, không import alias / server-only)

export const CHALLENGE_CODE_LENGTH = 8;
export const CHALLENGE_TTL_DAYS = 7;
/** Điểm dùng để tạo thách đấu phải là ván vừa chơi gần đây */
export const CHALLENGE_SCORE_MAX_AGE_MS = 60 * 60 * 1000;
export const MAX_SEED_LENGTH = 64;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newChallengeCode(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return [...random(CHALLENGE_CODE_LENGTH)].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

export function isChallengeCode(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z2-9]{8}$/.test(value);
}

/** Seed do game định nghĩa: chuỗi in được, ≤ 64 ký tự; số → chuỗi; không hợp lệ → null */
export function cleanSeed(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) value = String(value);
  if (typeof value !== "string") return null;
  const s = value.trim();
  if (!s || s.length > MAX_SEED_LENGTH || /[\u0000-\u001f\u007f]/.test(s)) return null;
  return s;
}

/** Điểm `score` có vượt `target` không, theo chiều của bảng xếp hạng */
export function beats(score: number, target: number, order: string): boolean {
  return order === "ASC" ? score < target : score > target;
}

/** Điểm tốt hơn giữa 2 lần chơi */
export function better(a: number, b: number, order: string): number {
  return order === "ASC" ? Math.min(a, b) : Math.max(a, b);
}
