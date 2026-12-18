const CODE_DIGITS = 8;
const CODE_TTL_SECONDS = 120;
const RESEND_COOLDOWN_SECONDS = 30;
const MAX_CODES_PER_WINDOW = 3;
const ISSUE_WINDOW_SECONDS = 10 * 60;
const MAX_VERIFY_PER_MINUTE = 8;
const MAX_VERIFY_PER_HOUR = 30;
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const encoder = new TextEncoder();

function requireCrypto(cryptoObject = globalThis.crypto) {
  if (!cryptoObject?.getRandomValues || !cryptoObject?.subtle) {
    throw new Error("web_crypto_unavailable");
  }
  return cryptoObject;
}

function toHex(bytes) {
  return [...new Uint8Array(bytes)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export function normalizeTelegramPhone(value) {
  if (typeof value !== "string") return null;
  const normalized = value.replace(/[\s()-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(normalized) ? normalized : null;
}

export function validateTelegramContact(message) {
  const senderId = message?.from?.id;
  const contact = message?.contact;
  if (message?.chat?.type !== "private") return { ok: false, error: "private_chat_required" };
  if (senderId === undefined || senderId === null || !contact?.user_id ||
      String(contact.user_id) !== String(senderId)) {
    return { ok: false, error: "contact_must_belong_to_sender" };
  }
  const phone = normalizeTelegramPhone(contact.phone_number);
  if (!phone) return { ok: false, error: "contact_phone_must_be_e164" };
  return { ok: true, telegramUserId: String(senderId), phoneE164: phone, chatId: message.chat.id };
}

export function generateTelegramLoginCode(cryptoObject = globalThis.crypto) {
  if (!cryptoObject?.getRandomValues) throw new Error("secure_random_unavailable");
  const cryptoApi = cryptoObject;
  const range = 0x100000000;
  const limit = range - (range % 100000000);
  const word = new Uint32Array(1);
  do cryptoApi.getRandomValues(word); while (word[0] >= limit);
  return String(word[0] % 100000000).padStart(CODE_DIGITS, "0");
}

export async function hmacLoginCode(code, secret, cryptoObject = globalThis.crypto) {
  const cryptoApi = requireCrypto(cryptoObject);
  if (typeof secret !== "string" || secret.length < 32) throw new Error("otp_hmac_secret_missing_or_weak");
  const key = await cryptoApi.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  return toHex(await cryptoApi.subtle.sign("HMAC", key, encoder.encode(code)));
}

export async function sha256Hex(value, cryptoObject = globalThis.crypto) {
  const cryptoApi = requireCrypto(cryptoObject);
  return toHex(await cryptoApi.subtle.digest("SHA-256", encoder.encode(value)));
}

export function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

async function sendTelegramMessage(env, chatId, text, replyMarkup) {
  if (!env.TELEGRAM_BOT_TOKEN) throw new Error("telegram_bot_token_missing");
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, reply_markup: replyMarkup }),
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error("telegram_send_failed");
  return result;
}

function database(env) {
  if (!env.PLAYHUB_DB) throw new Error("playhub_db_binding_missing");
  return env.PLAYHUB_DB;
}

async function consumeVerifyRateLimit(db, secret, clientIp, nowSeconds) {
  const minute = Math.floor(nowSeconds / 60) * 60;
  const hour = Math.floor(nowSeconds / 3600) * 3600;
  const safeIp = typeof clientIp === "string" && clientIp.length <= 64 ? clientIp : "unknown";
  const minuteKey = await hmacLoginCode(`verify-minute:${safeIp}`, secret);
  const hourKey = await hmacLoginCode(`verify-hour:${safeIp}`, secret);
  const statement = (key, windowStart) => db.prepare(`
    INSERT INTO auth_login_rate_limits (bucket_key, window_start, attempts, updated_at)
    VALUES (?, ?, 1, ?)
    ON CONFLICT(bucket_key) DO UPDATE SET
      attempts = CASE WHEN auth_login_rate_limits.window_start = excluded.window_start
        THEN auth_login_rate_limits.attempts + 1 ELSE 1 END,
      window_start = excluded.window_start,
      updated_at = excluded.updated_at
    RETURNING attempts
  `).bind(key, windowStart, nowSeconds);
  const [minuteRow, hourRow] = await Promise.all([
    statement(minuteKey, minute).first(),
    statement(hourKey, hour).first(),
  ]);
  return (minuteRow?.attempts ?? 0) <= MAX_VERIFY_PER_MINUTE &&
    (hourRow?.attempts ?? 0) <= MAX_VERIFY_PER_HOUR;
}

async function consumeIssueRateLimit(db, secret, telegramUserId, nowSeconds) {
  const cooldownKey = await hmacLoginCode(`issue-cooldown:${telegramUserId}`, secret);
  const windowKey = await hmacLoginCode(`issue-window:${telegramUserId}`, secret);
  const cooldown = await db.prepare(`
    INSERT INTO auth_login_rate_limits (bucket_key, window_start, attempts, updated_at)
    VALUES (?, ?, 1, ?)
    ON CONFLICT(bucket_key) DO UPDATE SET
      attempts = 1,
      window_start = excluded.window_start,
      updated_at = excluded.updated_at
    WHERE excluded.updated_at - auth_login_rate_limits.updated_at >= ?
    RETURNING attempts
  `).bind(cooldownKey, nowSeconds, nowSeconds, RESEND_COOLDOWN_SECONDS).first();

  const windowStart = Math.floor(nowSeconds / ISSUE_WINDOW_SECONDS) * ISSUE_WINDOW_SECONDS;
  const window = await db.prepare(`
    INSERT INTO auth_login_rate_limits (bucket_key, window_start, attempts, updated_at)
    VALUES (?, ?, 1, ?)
    ON CONFLICT(bucket_key) DO UPDATE SET
      attempts = CASE WHEN auth_login_rate_limits.window_start = excluded.window_start
        THEN auth_login_rate_limits.attempts + 1 ELSE 1 END,
      window_start = excluded.window_start,
      updated_at = excluded.updated_at
    RETURNING attempts
  `).bind(windowKey, windowStart, nowSeconds).first();

  return Boolean(cooldown) && (window?.attempts ?? 0) <= MAX_CODES_PER_WINDOW;
}

export async function issueTelegramLoginCode(message, env, now = Date.now()) {
  const contact = validateTelegramContact(message);
  if (!contact.ok) {
    if (message?.chat?.id && env.TELEGRAM_BOT_TOKEN) {
      await sendTelegramMessage(
        env, message.chat.id,
        "برای ورود، از گفت‌وگوی خصوصی ربات و دکمه «اشتراک‌گذاری شماره تلفن» استفاده کن. شماره باید متعلق به خودت باشد.",
        { remove_keyboard: true },
      );
    }
    return contact;
  }

  const db = database(env);
  const nowSeconds = Math.floor(now / 1000);
  const linkedPhone = await db.prepare(
    "SELECT id FROM users WHERE phone_e164 = ? AND COALESCE(telegram_user_id, '') <> ? LIMIT 1",
  ).bind(contact.phoneE164, contact.telegramUserId).first();
  if (linkedPhone) {
    await sendTelegramMessage(env, contact.chatId,
      "این شماره قبلاً به حساب دیگری متصل شده است. برای بررسی اتصال حساب از پشتیبانی PlayHub کمک بگیر.",
      { remove_keyboard: true });
    return { ok: false, error: "phone_already_linked" };
  }

  const secret = env.OTP_HMAC_SECRET;
  if (typeof secret !== "string" || secret.length < 32) throw new Error("otp_hmac_secret_missing_or_weak");

  const allowed = await consumeIssueRateLimit(db, secret, contact.telegramUserId, nowSeconds);
  if (!allowed) {
    await sendTelegramMessage(env, contact.chatId,
      "درخواست کد ورود محدود شده است. اگر تازه درخواست داده‌ای، ۳۰ ثانیه صبر کن؛ در غیر این صورت کمی بعد دوباره تلاش کن.",
      { remove_keyboard: true });
    return { ok: false, error: "login_code_rate_limited" };
  }

  let code;
  let codeHash;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    code = generateTelegramLoginCode();
    codeHash = await hmacLoginCode(code, secret);
    const collision = await db.prepare(
      "SELECT id FROM otp_challenges WHERE code_hash = ? AND consumed_at IS NULL AND expires_at > ? LIMIT 1",
    ).bind(codeHash, nowSeconds).first();
    if (!collision) break;
    code = null;
  }
  if (!code || !codeHash) throw new Error("login_code_generation_failed");

  const challengeId = crypto.randomUUID();
  await db.prepare(`
    INSERT INTO otp_challenges
      (id, phone_e164, telegram_user_id, code_hash, expires_at, attempts, consumed_at, created_at, last_sent_at)
    VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?)
  `).bind(
    challengeId, contact.phoneE164, contact.telegramUserId, codeHash,
    nowSeconds + CODE_TTL_SECONDS, nowSeconds, nowSeconds,
  ).run();

  try {
    await sendTelegramMessage(
      env,
      contact.chatId,
      `کد ورود PlayHub: ${code}\n\nاین کد تا ۲ دقیقه معتبر است و فقط یک‌بار استفاده می‌شود. آن را در سایت یا اپلیکیشن PlayHub وارد کن و در اختیار هیچ‌کس قرار نده.`,
      { remove_keyboard: true },
    );
  } catch (error) {
    await db.prepare("UPDATE otp_challenges SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL")
      .bind(nowSeconds, challengeId).run();
    throw error;
  }

  return { ok: true, expiresIn: CODE_TTL_SECONDS };
}

export async function verifyTelegramLoginCode({ code, clientIp }, env, now = Date.now()) {
  if (typeof code !== "string" || !/^\d{8}$/.test(code)) {
    return { ok: false, error: "invalid_or_expired_code" };
  }
  const db = database(env);
  const secret = env.OTP_HMAC_SECRET;
  if (typeof secret !== "string" || secret.length < 32) throw new Error("otp_hmac_secret_missing_or_weak");

  const nowSeconds = Math.floor(now / 1000);
  const allowed = await consumeVerifyRateLimit(db, secret, clientIp, nowSeconds);
  if (!allowed) return { ok: false, error: "too_many_attempts" };

  const codeHash = await hmacLoginCode(code, secret);
  const challenge = await db.prepare(`
    SELECT id, phone_e164, telegram_user_id, code_hash, expires_at, attempts
    FROM otp_challenges
    WHERE code_hash = ? AND consumed_at IS NULL AND expires_at > ?
    ORDER BY created_at DESC LIMIT 1
  `).bind(codeHash, nowSeconds).first();

  if (!challenge || challenge.attempts >= 5 || !constantTimeEqual(challenge.code_hash, codeHash)) {
    return { ok: false, error: "invalid_or_expired_code" };
  }

  const linkedPhone = await db.prepare(
    "SELECT id FROM users WHERE phone_e164 = ? AND telegram_user_id <> ? LIMIT 1",
  ).bind(challenge.phone_e164, challenge.telegram_user_id).first();
  if (linkedPhone) return { ok: false, error: "account_link_conflict" };

  const tokenBytes = new Uint8Array(32);
  crypto.getRandomValues(tokenBytes);
  const accessToken = bytesToBase64Url(tokenBytes);
  const tokenHash = await sha256Hex(accessToken);
  const expiresAt = nowSeconds + SESSION_TTL_SECONDS;
  // Unique marker prevents two concurrent submissions from both treating the same challenge as consumed.
  const markerBytes = new Uint32Array(1);
  crypto.getRandomValues(markerBytes);
  const consumedMarker = nowSeconds * 1_000_000 + (markerBytes[0] % 1_000_000);

  const results = await db.batch([
    db.prepare(`
      UPDATE otp_challenges SET consumed_at = ?
      WHERE id = ? AND code_hash = ? AND consumed_at IS NULL AND expires_at > ? AND attempts < 5
    `).bind(consumedMarker, challenge.id, codeHash, nowSeconds),
    db.prepare(`
      INSERT INTO users
        (id, provider, provider_user_id, created_at, last_seen_at, phone_e164, telegram_user_id)
      SELECT ?, 'telegram', ?, ?, ?, ?, ? WHERE changes() = 1
      ON CONFLICT(provider, provider_user_id) DO UPDATE SET
        last_seen_at = excluded.last_seen_at,
        phone_e164 = excluded.phone_e164,
        telegram_user_id = excluded.telegram_user_id
    `).bind(
      crypto.randomUUID(), challenge.telegram_user_id,
      new Date(now).toISOString(), new Date(now).toISOString(),
      challenge.phone_e164, challenge.telegram_user_id,
    ),
    db.prepare(`
      INSERT INTO profiles (user_id, display_name)
      SELECT id, 'کاربر PlayHub' FROM users
      WHERE provider = 'telegram' AND provider_user_id = ?
        AND EXISTS (SELECT 1 FROM otp_challenges WHERE id = ? AND consumed_at = ?)
      ON CONFLICT(user_id) DO NOTHING
    `).bind(challenge.telegram_user_id, challenge.id, consumedMarker),
    db.prepare(`
      INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at)
      SELECT ?, id, ?, ? FROM users
      WHERE provider = 'telegram' AND provider_user_id = ?
        AND EXISTS (SELECT 1 FROM otp_challenges WHERE id = ? AND consumed_at = ?)
    `).bind(
      tokenHash, expiresAt, nowSeconds,
      challenge.telegram_user_id, challenge.id, consumedMarker,
    ),
  ]);

  if ((results?.[0]?.meta?.changes ?? 0) !== 1 || (results?.[3]?.meta?.changes ?? 0) !== 1) {
    return { ok: false, error: "invalid_or_expired_code" };
  }

  const user = await db.prepare(`
    SELECT users.id, profiles.display_name
    FROM users LEFT JOIN profiles ON profiles.user_id = users.id
    WHERE users.provider = 'telegram' AND users.provider_user_id = ?
    LIMIT 1
  `).bind(challenge.telegram_user_id).first();

  return {
    ok: true,
    accessToken,
    expiresIn: SESSION_TTL_SECONDS,
    user: { id: user.id, displayName: user.display_name || "کاربر PlayHub" },
  };
}

export async function handleTelegramUpdate(update, env) {
  const message = update?.message;
  if (!message || message.chat?.type !== "private") return { ok: true, ignored: true };

  if (message.contact) return issueTelegramLoginCode(message, env);

  const command = typeof message.text === "string" ? message.text.trim().split(/\s+/, 1)[0] : "";
  if (command === "/start" || command === "/login") {
    await sendTelegramMessage(
      env,
      message.chat.id,
      "برای ورود به PlayHub، دکمه زیر را بزن و شماره تلفن خودت را از طریق تلگرام به اشتراک بگذار.",
      {
        keyboard: [[{ text: "اشتراک‌گذاری شماره تلفن", request_contact: true }]],
        resize_keyboard: true,
        one_time_keyboard: true,
      },
    );
    return { ok: true, action: "contact_requested" };
  }

  return { ok: true, ignored: true };
}

export const TELEGRAM_LOGIN_POLICY = Object.freeze({
  codeDigits: CODE_DIGITS,
  codeTtlSeconds: CODE_TTL_SECONDS,
  resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
  maxCodesPerWindow: MAX_CODES_PER_WINDOW,
  issueWindowSeconds: ISSUE_WINDOW_SECONDS,
  maxVerifyPerMinute: MAX_VERIFY_PER_MINUTE,
  maxVerifyPerHour: MAX_VERIFY_PER_HOUR,
  sessionTtlSeconds: SESSION_TTL_SECONDS,
});
