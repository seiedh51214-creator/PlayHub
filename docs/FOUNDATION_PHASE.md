# PlayHub — Foundation phase

This document records the initial architecture and schema foundation. The current Telegram-only login implementation is developed separately on `feature/telegram-code-login`.

## Existing backend resources

- Cloudflare Worker: `playhub-api`
- D1 binding: `PLAYHUB_DB`
- Durable Object binding: `ROOMS` (`RoomDurableObject`)
- Core tables: `users`, `profiles`, `auth_sessions`, `rooms`, `room_players`, `game_events`, `game_results`, and `ws_tickets`.
- Existing Worker secrets include `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET`.

No production Worker or database changes are made by this branch. Migrations are source artifacts and must be applied to staging first.

## Identity schema

File: `migrations/0002_identity_social_rooms.sql`

Adds:
- Unique optional phone, Telegram user ID, and username fields to users.
- OTP challenge storage with expiry, attempt count, and one-time consumption fields. Only a keyed hash of the code is stored.
- Friend requests and canonical friendship pairs.
- Room code, lock flag, and JSON settings fields.

File: `migrations/0003_telegram_login_rate_limits.sql`

Adds hashed-IP rate-limit buckets for Telegram code verification.

File: `migrations/0004_phone_hash_only.sql`

Removes raw phone columns and stores only a keyed HMAC fingerprint in `phone_hash`. The separate `PHONE_HASH_SECRET` must remain stable.

## Telegram-only identity flow

1. The user opens the official PlayHub bot in a private Telegram chat and sends `/start`.
2. The bot presents Telegram's request-contact button.
3. The backend accepts a contact only when `contact.user_id` matches `message.from.id`; contacts belonging to another person and group-chat requests are rejected.
4. The backend associates the Telegram user ID with the shared E.164 phone number.
5. The bot generates an 8-digit, cryptographically random code and sends it in the same private Telegram chat. No SMS provider is used.
6. The code expires after two minutes. Only an HMAC-SHA-256 hash is stored in D1.
7. Web/Android sends the code to the HTTPS verification endpoint. D1 consumes the challenge atomically and the API returns a random 30-day bearer session; only a SHA-256 hash of the session token is stored in `auth_sessions`.
8. The Telegram identity is the shared account identity for web and Android. A Telegram ID and phone number can each be linked to only one PlayHub account.

The Telegram bot token, webhook secret, and OTP HMAC secret must remain Cloudflare Worker secrets. Never commit them or return them to clients.

## Friend system contract

- Search by username (case-insensitive, exact/prefix search; do not expose phone numbers or Telegram IDs).
- Create request, accept, reject, cancel, list friends, and remove friendship.
- A user cannot request themselves or create duplicate pending requests.
- Friend endpoints require an authenticated session and enforce ownership server-side.

## Room controls contract

- Room codes are generated server-side with a cryptographically secure random generator, are unique, and are not sequential.
- Private locked rooms reject joins unless the user has the valid code and the room is accepting players.
- Room capacity remains 2–4 for UNO. Chess must be constrained to exactly two players in application validation.
- UNO settings default to the requested +2/+4 stacking rule. The exact stacking semantics must be fixed in the game engine and tested; clients cannot override room rules.
- Room membership, lock state, game state, and turn validation are authoritative on the server/Durable Object, not trusted from the client.

## Next implementation order

1. Finish Telegram webhook and verify endpoint integration, then test on staging.
2. Connect web and Android login screens to the same API.
3. Implement authenticated friend endpoints.
4. Implement room-code lookup, lock/unlock, and matchmaking.
5. Integrate deterministic UNO rules and validate chess multiplayer.
6. Add admin authorization and audit logging.

## Validation checklist before production migration

- Take a D1 backup and inspect current row counts.
- Apply migrations to a staging D1 database first.
- Test unique constraints, foreign keys, duplicate friend requests, and room-code collisions.
- Verify code expiry, resend cooldown, rate limits, one-time consumption, and concurrent verification.
- Confirm Telegram contact ownership validation.
- Confirm no secrets are present in source control or API responses.
