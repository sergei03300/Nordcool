# Chat assistant (Mastra)

Online consultant for the shop: finds parts by number or unit model, explains delivery, payment and the account,
shows the customer's orders and prepares an order for a signed-in customer. The order is created only when the
customer presses **Confirm order** on the card in the chat; the model itself cannot place it.

## How it fits together

```
browser chat widget ──> shop /api/chat ──(token: who the visitor is)──> assistant /shop/chat ──> model (Claude)
                                                                              │
                         shop /api/agent/<tool>  <──(token, 60 s)────────────┘   search, product, models, delivery,
                                                                                  profile, orders, prepare_order
browser "Confirm order" ──> shop /api/chat/confirm  (session cookie + signed proposal) ──> order
```

- The assistant has no public port. Only the shop calls it, inside the Docker network.
- The shop decides who the visitor is (customer session or an anonymous `nc_chat` cookie) and signs it into a
  5-minute HS256 token with `AGENT_SECRET`. Memory threads belong to that visitor.
- Tools call back into the shop with their own short token. The customer id always comes from the token,
  never from the model, so the assistant cannot read someone else's orders.
- `prepare_order` returns a signed proposal that goes straight to the chat card; the model never sees it.
  `/api/chat/confirm` checks the session, the proposal's customer, current prices and one-time use.
- Limits: 40 messages per visitor per hour, 3000 per day for the whole shop
  (`AGENT_MSGS_PER_VISITOR_HOUR`, `AGENT_MSGS_PER_DAY` in the shop's .env).
- Conversation memory is stored in the shop's PostgreSQL, schema `assistant` (the shop's tables are untouched).

## What the assistant knows

- `src/mastra/agents/knowledge.ts`: how the site is organised and the rules of the conversation and ordering.
- Everything that changes (prices, stock, delivery prices, payment terms, info pages, FAQ) is read live through
  tools, so edits in the admin reach the assistant at once.

## Server (test.briholm.pl)

```
sudo briholm-update            # pull the latest code (also installs the command below)
sudo briholm-assistant on      # asks for the Anthropic API key once (hidden input), builds and starts it
sudo briholm-assistant status  # container state + whether the chat is enabled
sudo briholm-assistant logs
sudo briholm-assistant key     # replace the key
sudo briholm-assistant off
```

The key is stored in `/opt/briholm/assistant.env` (root only) and only the assistant container reads it.
Model: `AGENT_MODEL=anthropic/claude-sonnet-5-5` in the same file (any Mastra `provider/model` id works with that
provider's key, e.g. `anthropic/claude-haiku-5-5` for lower cost).

## Local development

```
cd agent && npm ci
# shop .env: AGENT_URL=http://localhost:4111  AGENT_SECRET=<32+ chars>
DATABASE_URL=... AGENT_SECRET=<same> SHOP_INTERNAL_URL=http://localhost:3000 ANTHROPIC_API_KEY=... npm run dev
```

Without a model key, use the scripted stub: `node test/stub-llm.mjs`, then start the assistant with
`AGENT_MODEL=stub/stub AGENT_MODEL_URL=http://localhost:9999/v1`. In the chat: `find 14-00326-05`,
`order NC-0209 x1 locker KRA01M`, `my orders`.

Checks: `npm run typecheck`, `npm test`, `npm run build`.
