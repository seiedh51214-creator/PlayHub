# PlayHub — audit of the deployed Worker

Inspection date: 2026-12-18
Target: Cloudflare Worker `playhub-api` and its bound D1 database. This is a read-only audit; no production Worker or D1 changes were made.

## Confirmed API surface

- `GET /`: service/version information.
- `GET /health`: checks D1 connectivity.
- `GET /api/v1/status`: currently reports `guestAuth: true` and `telegramAuth: false`.
- `GET /api/v1/games`: returns UNO (2–4) and chess (2).
- `POST /api/v1/auth/guest`: creates a guest user and a 30-day bearer session.
- `GET /api/v1/me`: reads the current session.
- `POST /api/v1/rooms`: creates a room; returns a UUID room ID.
- `POST /api/v1/rooms/:id/join`: joins by UUID room ID.
- `GET /api/v1/rooms`: lists waiting public rooms and the caller's own rooms.
- `POST /api/v1/rooms/:id/ticket`: issues a short-lived WebSocket ticket.
- `POST /api/v1/telegram/setup`: configures the bot webhook after an authenticated request.
- `POST /telegram/webhook`: validates Telegram's webhook secret header.
- WebSocket endpoint: `/ws/rooms/:id`.

## Important gaps relative to the product requirements

1. **Authentication is still guest-only.** The status endpoint explicitly reports `telegramAuth: false`; guest login creates a random guest identity. There is no OTP request/verify flow in the inspected route table.
2. **Telegram contact sharing is not handled.** The webhook currently processes text messages/commands. A contact-only update has no `message.text` and is ignored. The required `contact.user_id === message.from.id` ownership check is not implemented.
3. **SMS provider integration is absent.** No provider binding or OTP endpoints were found. Do not send SMS until a provider is deliberately selected and credentials are configured as secrets.
4. **Friend endpoints are absent.** The database migration adds the schema, but API routes and authorization checks still need implementation.
5. **Room codes and lock controls are absent.** Current create response exposes a UUID room ID; join accepts that UUID. The new migration adds room-code and lock columns but does not change Worker behavior.
6. **UNO stacking is explicitly rejected.** The current game engine returns `stacking_not_allowed` when a player attempts to stack on a pending draw penalty. This conflicts with the requested +2/+4 stacking.
7. **Chess engine is bundled, but multiplayer start conditions need verification.** The Durable Object source contains chess.js-backed state handling. A waiting WebSocket may report `chess_engine_not_deployed` until two players are present; validate actual two-player behavior with integration tests.
8. **No server-side AI player was confirmed.** The current game initialization is based on the room's connected player IDs. A medium-strength chess AI and UNO bot are not yet established by this audit.
9. **Matchmaking is incomplete.** Public waiting-room listing exists, but a dedicated atomic quick-match queue was not found.
10. **Admin, notifications, chat, ranking, and monetization** are not part of the current inspected API surface. This matches the decision to defer most of them, except the admin panel which remains a later required feature.

## Recommended next coding slice

- Keep guest auth available only as a development fallback, behind an explicit environment flag; do not treat it as production authentication.
- Implement Telegram webhook contact ownership validation and a pending phone-link flow.
- Add OTP request/verify endpoints with HMAC-hashed codes, short expiry, rate limiting, resend cooldown, bounded attempts, and atomic one-time consumption.
- Connect the SMS provider only after provider selection and secret setup.
- Implement authenticated friend APIs.
- Implement room-code generation and locked-room enforcement server-side.
- Update UNO rules with tests for +2-on-+2 and +4-on-+4 (and explicitly define whether cross-stacking is allowed before implementation).
- Implement quick-match as an atomic queue, plus server-controlled bot seats and medium chess AI.
- Add admin authorization/audit logging after the core user model is stable.

## Safety and deployment note

The existing Worker is a bundled production script containing third-party chess library code. Do not overwrite or redeploy it by string-patching a minified bundle. Build and test maintainable source modules first, preserve the current deployed script as a rollback point, and deploy only after staging tests pass.
