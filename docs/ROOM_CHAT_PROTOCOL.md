# Room chat WebSocket protocol

The room Durable Object accepts these client messages in addition to game actions:

- `{"type":"chat","text":"..."}`: text is trimmed and limited to 500 characters. The Durable Object stores the latest 100 messages in its per-room persistent storage and broadcasts each message to connected players.
- `{"type":"reaction","emoji":"👍"}`: accepts only 👍, ❤️, 😂, 😮, and 👏, then broadcasts the reaction to connected players.
- On a new WebSocket connection, the server sends the room's most recent chat messages after the connected event.

Messages are associated with the authenticated WebSocket attachment, not a client-supplied user ID. Display names are read from the user's profile. The web client renders all chat content through text nodes rather than interpreting it as HTML.
