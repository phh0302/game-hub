import { test } from "node:test";
import assert from "node:assert/strict";
import { isPlatformTermsUpToDate, PLATFORM_TERMS_VERSION } from "../../src/modules/developer/terms.ts";
import { PLATFORM_TERMS } from "../../src/content/platform-terms.ts";

test("Điều khoản Platform API: chỉ phiên bản hiện tại mới được tạo key", () => {
  assert.match(PLATFORM_TERMS_VERSION, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(isPlatformTermsUpToDate({ platformTermsVersion: PLATFORM_TERMS_VERSION }), true);
  assert.equal(isPlatformTermsUpToDate({ platformTermsVersion: null }), false);
  assert.equal(isPlatformTermsUpToDate({ platformTermsVersion: "2026-01-01" }), false);
});

test("Nội dung vi/en cùng số mục, không còn chỗ [CẦN QUYẾT ĐỊNH]", () => {
  assert.equal(PLATFORM_TERMS.vi.sections.length, PLATFORM_TERMS.en.sections.length);
  PLATFORM_TERMS.vi.sections.forEach((s, i) => assert.equal(s.items.length, PLATFORM_TERMS.en.sections[i]!.items.length, s.heading));
  const all = JSON.stringify(PLATFORM_TERMS);
  assert.doesNotMatch(all, /CẦN QUYẾT ĐỊNH|CẦN KIỂM TRA|TODO/);
});
