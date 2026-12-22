# Production Worker snapshot

These files mirror the production Cloudflare Worker bundle as of 2026-12-22 (updated 17:14 UTC), including the administrative API update. The Worker is currently deployed as `playhub-api`.

- `worker.js` is the main module.
- `uno-engine.js` is its imported game module.
- `progression-worker.js` tracks the separately deployed `playhub-progression` Worker, including the bounded wait for the authoritative game result before XP claims.
- The production Worker configuration and secrets remain in Cloudflare; they must never be copied into this repository.
- When deploying an update, preserve the existing bindings: `PLAYHUB_DB`, `ROOMS`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `OTP_HMAC_SECRET`, `PHONE_HASH_SECRET`, and `PLAYHUB_ADMIN_PHONE`.
- Do not replace the live Worker with a partial source module from `worker/src`; it does not yet contain the complete Durable Object and route implementation.
