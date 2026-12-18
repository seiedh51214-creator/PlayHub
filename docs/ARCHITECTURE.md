# PlayHub architecture

## Hosting responsibilities

- **GitHub Pages** is the only host for the public website and static frontend in `/web`.
- **Cloudflare Workers** hosts the backend API and WebSocket room gateway.
- **Cloudflare D1** stores users, authentication sessions, rooms, friendships, and game records.
- **Cloudflare Durable Objects** coordinate live room state.
- **GitHub repository** stores source code and version history; it is not the runtime user database.

The frontend must call the Cloudflare Worker API. It must not be deployed to Cloudflare Pages.

## Deployment

The workflow `.github/workflows/deploy-pages.yml` deploys the contents of `web/` to GitHub Pages after changes reach `main`. GitHub Pages must be enabled in repository Settings -> Pages with **Build and deployment: GitHub Actions**. The first deployment cannot complete until that repository setting is enabled and the foundation branch is merged to main (or the workflow is manually dispatched after Pages is enabled).

## Cloudflare resources

Keep the existing `playhub-api` Worker, `playhub-db` D1 database, and `RoomDurableObject`. These are backend resources and are not the public website host.

## Environment

The frontend API base URL is configured in `web/app.js` and currently points to the existing `playhub-api` Worker. Never place Telegram bot tokens, SMS provider credentials, or other secrets in frontend files.
