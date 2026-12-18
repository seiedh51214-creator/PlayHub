# PlayHub — Foundation phase

This document records the first implementation slice on the isolated branch `feature/playhub-foundation`.

## Existing production resources inspected

- Cloudflare Worker: `playhub-api`
- D1 binding: `PLAYHUB_DB`
- Durable Object binding: `ROOMS` (`RoomDurableObject`)
- Existing tables include `users`, `profiles`, `auth_sessions`, `rooms`, `room_players`, `game_events`, `game_results`, and `ws_tickets`.
- Existing Worker secrets include `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET`.

No production Worker or database changes are made by this branch. The migration below is a reviewed source artifact and must be applied only after backup and validation.

## Migration 0002

File: `migrations/0002_identity_social_rooms.sql`

Adds:
- Unique optional phone, Telegram user ID, and username fields to users.
- OTP challenge storage with expiry, attempt count, and one-time consumption fields. Only a keyed hash of the OTP is stored.
- Friend requests and canonical friendship pairs.
- Room code, lock flag, and JSON settings fields.

## Required identity flow

1. The user starts the official PlayHub Telegram bot.
2. Bot accepts a contact only when Telegram confirms that the shared contact belongs to the sender (contact user ID equals sender user ID).
3. Backend binds that Telegram user ID to the verified E.164 phone number. A Telegram ID or phone number must never be accepted from arbitrary client text as proof.
4. Backend creates a short-lived OTP challenge and asks the configured SMS provider to send the code.
5. OTP is stored as HMAC-SHA-256 using a server-side secret, with a short expiry, attempt limit, resend cooldown, and per-phone/IP rate limits.
6. Web/Android client submits challenge ID and code over HTTPS. Verification consumes the challenge atomically and issues a random session token; only a hash of the session token is stored in `auth_sessions`.
7. One Telegram account and one verified phone number can be linked to only one PlayHub user.

The Telegram bot token, webhook secret, SMS credentials, and OTP HMAC secret must remain Cloudflare secrets. Never commit them or return them to clients.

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

1. Implement and test Worker identity endpoints and Telegram webhook contact validation.
2. Select and connect an SMS provider; no provider credentials are currently configured.
3. Implement authenticated friend endpoints.
4. Implement room-code lookup, lock/unlock, and matchmaking.
5. Implement deterministic UNO rules and chess move validation.
6. Connect the Native Android client and web client to the same API.
7. Add admin authorization and audit logging.

## Validation checklist before production migration

- Take a D1 backup and inspect current row counts.
- Apply migration to a staging D1 database first.
- Test unique constraints, foreign keys, duplicate friend requests, and room-code collisions.
- Verify OTP expiry, resend cooldown, attempt lockout, one-time consumption, and race conditions.
- Confirm bot contact ownership validation.
- Confirm no secrets are present in source control or API responses.
