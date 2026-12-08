---
"@boldvideo/bold-js": minor
---

Add short-lived AI access token support (`getAccessToken`) for direct browser streaming and gated AI routes:

- Support `createClient({ getAccessToken })` and `createClient(apiKey, { getAccessToken })` with in-memory token caching, single-flight refresh deduplication, proactive refresh before expiry, and a single retry on HTTP 401 across `chat`, `search`, `recommendations`, `listConversations`, `getConversation`, `deleteConversation`, and `voice.createSession`.
- Add `bold.ai.createAccessToken({ viewer, access, ttlSeconds? })` for server-side token minting (`POST /api/v1/ai/tokens`).
- Add `bold.ai.deleteConversation(conversationId, options?)`, `bold.ai.clearAccessToken()`, `bold.ai.refreshAccessToken()`, and the `isAccessScopeChangedError(error)` type guard for `409 ai_access_scope_changed`.
- Route `bold.ai.listConversations({ limit?, offset? })` to token-scoped `GET /api/v1/ai/chat` automatically when `getAccessToken` is configured, without requiring manual `viewer` or `access` query parameters.
