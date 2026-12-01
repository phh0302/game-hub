// Phiên bản điều khoản người đăng game. ĐỔI chuỗi này khi sửa nội dung điều khoản
// → mọi studio phải đồng ý lại trước khi tạo game / upload tiếp.
export const DEVELOPER_TERMS_VERSION = "2026-11-09";

export function isTermsUpToDate(studio: { termsVersion: string | null }) {
  return studio.termsVersion === DEVELOPER_TERMS_VERSION;
}

// Phiên bản Điều khoản Platform API (game chạy ngoài hub). ĐỔI chuỗi này khi sửa nội dung
// src/content/platform-terms.ts → studio phải đồng ý lại trước khi tạo key mới (key cũ vẫn chạy).
export const PLATFORM_TERMS_VERSION = "2026-12-01";

export function isPlatformTermsUpToDate(studio: { platformTermsVersion: string | null }) {
  return studio.platformTermsVersion === PLATFORM_TERMS_VERSION;
}
