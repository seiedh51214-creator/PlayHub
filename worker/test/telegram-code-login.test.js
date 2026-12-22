import test from "node:test";
import assert from "node:assert/strict";
import {
  constantTimeEqual,
  generateTelegramLoginCode,
  hmacLoginCode,
  normalizeTelegramPhone,
  normalizeRequestedIranPhone,
  validateTelegramContact,
  TELEGRAM_LOGIN_POLICY,
  verifiedAccountRole,
} from "../src/auth/telegram-code-login.js";

test("accepts only a contact belonging to the sender in a private chat", () => {
  const valid = validateTelegramContact({
    from: { id: 12345 },
    chat: { id: 12345, type: "private" },
    contact: { user_id: 12345, phone_number: "+989121234567" },
  });
  assert.deepEqual(valid, {
    ok: true,
    telegramUserId: "12345",
    phoneE164: "+989121234567",
    chatId: 12345,
  });

  assert.equal(validateTelegramContact({
    from: { id: 12345 },
    chat: { id: 12345, type: "private" },
    contact: { user_id: 99999, phone_number: "+989121234567" },
  }).error, "contact_must_belong_to_sender");
});

test("rejects group chats, missing ownership and malformed phone numbers", () => {
  assert.equal(validateTelegramContact({
    from: { id: 1 }, chat: { id: -10, type: "group" },
    contact: { user_id: 1, phone_number: "+989121234567" },
  }).error, "private_chat_required");

  assert.equal(validateTelegramContact({
    from: { id: 1 }, chat: { id: 1, type: "private" },
    contact: { phone_number: "+989121234567" },
  }).error, "contact_must_belong_to_sender");

  assert.equal(normalizeTelegramPhone("09121234567"), null);
  assert.equal(normalizeTelegramPhone("+98912 123 4567"), "+989121234567");
  assert.equal(normalizeTelegramPhone("+0123456789"), null);
});

test("generates fixed-length numeric codes with leading zeroes preserved", () => {
  const deterministicCrypto = {
    subtle: globalThis.crypto.subtle,
    getRandomValues(array) {
      array[0] = 7;
      return array;
    },
  };
  assert.equal(generateTelegramLoginCode(deterministicCrypto), "00000007");
  assert.equal(TELEGRAM_LOGIN_POLICY.codeDigits, 8);
});

test("HMAC hashes are stable and do not expose the plaintext code", async () => {
  const first = await hmacLoginCode("01234567", "a".repeat(32));
  const second = await hmacLoginCode("01234567", "a".repeat(32));
  const other = await hmacLoginCode("01234568", "a".repeat(32));
  assert.equal(first, second);
  assert.notEqual(first, other);
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, "01234567");
});

test("constant-time comparison accepts exact matches only", () => {
  assert.equal(constantTimeEqual("abcdef", "abcdef"), true);
  assert.equal(constantTimeEqual("abcdef", "abcdeg"), false);
  assert.equal(constantTimeEqual("abc", "abcd"), false);
  assert.equal(constantTimeEqual(null, "abcd"), false);
});

test("normalizes Iranian mobile input formats for phone-first login", () => {
  assert.equal(normalizeRequestedIranPhone("09940946359"), "+989940946359");
  assert.equal(normalizeRequestedIranPhone("۰۹۹۴۰۹۴۶۳۵۹"), "+989940946359");
  assert.equal(normalizeRequestedIranPhone("+989940946359"), "+989940946359");
  assert.equal(normalizeRequestedIranPhone("00989940946359"), "+989940946359");
  assert.equal(normalizeRequestedIranPhone("0994094635"), null);
  assert.equal(normalizeRequestedIranPhone("09123456789"), "+989123456789");
  assert.equal(normalizeRequestedIranPhone("123456"), null);
});


test("assigns admin only when the verified phone fingerprint matches the server secret", async () => {
  const env = {
    PLAYHUB_ADMIN_PHONE: "09123456789",
    PHONE_HASH_SECRET: "p".repeat(40),
  };
  const adminHash = await hmacLoginCode("phone:+989123456789", env.PHONE_HASH_SECRET);
  const userHash = await hmacLoginCode("phone:+989876543210", env.PHONE_HASH_SECRET);
  assert.equal(await verifiedAccountRole(adminHash, env), "admin");
  assert.equal(await verifiedAccountRole(userHash, env), "user");
  assert.equal(await verifiedAccountRole(userHash, { ...env, PLAYHUB_ADMIN_PHONE: "" }), "user");
});
