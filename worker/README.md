# PlayHub Worker

## Production status — 18 December 2026

The production Worker is deployed as `playhub-api` at:

`https://playhub-api.seiedh51214.workers.dev`

The production backend currently includes:

- Telegram contact verification and one-time login codes.
- Persistent user profiles with editable display name, unique username, and biography.
- Authenticated friend requests, accepted-friend lists, public profile lookup by username, and friend removal.
- Private text messaging restricted to accepted friends; messages are limited to 1,000 characters and the latest 50 are returned per conversation.
- D1 storage for users, profiles, rooms, friendships, and game events.
- WebSocket rooms coordinated by the `RoomDurableObject` Durable Object.
- UNO v2 rules engine, including draw penalties, stacking, UNO calls, and +4 challenges.
- Chess move validation through the bundled `chess.js` engine.
- Bot seats for UNO and chess, with the web client connecting a separate bot session.
- Public rooms and private rooms that can be joined using the room ID.

The production Worker was updated on 18 December 2026. Its D1 schema includes profile bio, friend request, friendship, and direct-message tables. The `direct_messages` table from migration `0007_direct_messages.sql` has been applied to production.

## Modules in this directory

- `src/games/uno.js`: maintained UNO rules engine. This is the module imported by the deployed production Worker.
- `src/auth/telegram-code-login.js`: source module for Telegram-only login behavior. The deployed Worker currently contains its integrated implementation in the uploaded Worker bundle.

Run the unit tests from this directory:

```bash
npm test
```

## Deployment and source-of-truth note

The live Worker is currently deployed as a Cloudflare-uploaded bundle. The repository tracks the modular UNO engine, Telegram auth helper, migrations, and tests, but it does not yet contain a complete maintainable source entrypoint for every production route and the Durable Object. The social API routes were added to the deployed bundle while preserving its existing D1, Durable Object, and secret bindings. Do not deploy a replacement Worker from this directory until that canonical entrypoint and its Wrangler configuration have been checked in and reviewed. Existing production bindings and secrets must be preserved during any future deployment.

Required production bindings/secrets:

- D1: `PLAYHUB_DB`
- Durable Object namespace: `ROOMS`
- Secrets: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `OTP_HMAC_SECRET`, `PHONE_HASH_SECRET`

The Worker does not send SMS. It verifies the user's own Telegram contact and sends the one-time login code to the user's private Telegram chat.
