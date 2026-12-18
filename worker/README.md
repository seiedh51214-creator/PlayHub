# PlayHub UNO engine (development source)

This directory is the maintainable, testable source for the UNO rules module. It is intentionally separate from the deployed Cloudflare Worker until integration tests and a staging deployment are ready.

## Rules implemented in this phase

- 2–4 human players, seven cards per player, standard 108-card deck.
- A player may stack a `draw2` only on a pending `draw2`, and a `wild4` only on a pending `wild4`.
- Cross-stacking (`draw2` on `wild4` or vice versa) is rejected.
- The draw penalty accumulates across a stack; the target may stack a matching penalty card or accept the full penalty and lose the turn.
- A `wild4` may be challenged if it has not been stacked over. The challenge checks whether its player held a card matching the previous color.
- Existing UNO call/catch behavior and the normal special-card effects are retained in the rules module.

## Development

Run `npm test` from this directory. The module uses only Web Platform crypto APIs and has no runtime dependency.

## Deployment boundary

This module is not yet connected to the production Worker. Do not apply database migrations or deploy Worker changes as part of this phase. The next step is to wire the tested rules module into the maintainable Worker source and run room-level WebSocket integration tests against a staging database.
