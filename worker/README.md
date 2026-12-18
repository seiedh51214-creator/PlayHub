# PlayHub Worker development modules

This directory contains maintainable, testable backend modules that are kept separate from the currently deployed bundled Worker until route integration and staging checks are complete.

## Modules

- `src/games/uno.js`: isolated UNO rules engine.
- `src/auth/telegram-code-login.js`: Telegram contact ownership validation, code issuance, verification, rate limiting, and session creation for the Telegram-only login flow.

## Telegram login prerequisites

The login module expects:
- D1 binding `PLAYHUB_DB`.
- Worker secrets `TELEGRAM_BOT_TOKEN`, `OTP_HMAC_SECRET`, and `PHONE_HASH_SECRET`.
- Migration `0002_identity_social_rooms.sql` before `0003_telegram_login_rate_limits.sql`.
- Route integration for the existing Telegram webhook and `POST /api/v1/auth/telegram/verify`.

The module does not send SMS. It sends a one-time 8-digit code through the user's private Telegram chat after validating that the shared contact belongs to the sender.

## Development

Run `npm test` from this directory. The modules use Node's built-in test runner and Web Crypto APIs; there are no runtime dependencies.

## Deployment boundary

The modules are not yet connected to the production Worker. Do not apply migrations to production or deploy Worker changes as part of this phase. Complete route integration, D1 migration tests, and a staging end-to-end test first.
