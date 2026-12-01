import { test } from "node:test";
import assert from "node:assert/strict";
import { beats, better, cleanSeed, isChallengeCode, newChallengeCode } from "../../src/modules/challenges/rules.ts";

test("mã thách đấu 8 ký tự, bỏ ký tự dễ nhầm", () => {
  const c = newChallengeCode();
  assert.ok(isChallengeCode(c), c);
  assert.equal(isChallengeCode("ABCDEFG1"), false); // có số 1
  assert.equal(isChallengeCode("abcdefgh"), false);
  assert.equal(isChallengeCode("ABCDEFG"), false);
});

test("seed: chuỗi ≤ 64 ký tự, số thành chuỗi, còn lại null", () => {
  assert.equal(cleanSeed(" level-7 "), "level-7");
  assert.equal(cleanSeed(12345), "12345");
  assert.equal(cleanSeed(""), null);
  assert.equal(cleanSeed("x".repeat(65)), null);
  assert.equal(cleanSeed("a\nb"), null);
  assert.equal(cleanSeed({}), null);
  assert.equal(cleanSeed(Number.NaN), null);
});

test("vượt điểm theo chiều bảng xếp hạng", () => {
  assert.equal(beats(11, 10, "DESC"), true);
  assert.equal(beats(10, 10, "DESC"), false);
  assert.equal(beats(9_000, 10_000, "ASC"), true);
  assert.equal(beats(10_000, 10_000, "ASC"), false);
  assert.equal(better(3, 7, "DESC"), 7);
  assert.equal(better(3, 7, "ASC"), 3);
});
