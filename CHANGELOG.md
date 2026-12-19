# @boldvideo/bold-js

## 3.8.0

### Minor Changes

- 92d5c54: Add opt-in viewer history, direct conversation lookup and keyword search across conversations and library results. Chat accepts an optional first-turn starter. Existing chat, conversation and video search calls stay compatible.

## 3.7.0

### Minor Changes

- 913f6ab: Add `viewers.findOrCreate` for external IDs, viewer profile and notification fields on creation, and paginated viewer listing. Fetch timed captions with `videos.getTranscriptVtt`. Progress saves now report `rateLimited`, and `completeProgress` and `resetProgress` control completion explicitly. Configure timeout, cancellation and Node redirect limits on the client or individual video and viewer calls.

### Patch Changes

- 913f6ab: Stop writing request failures and response content to the console. Callers still receive request errors and HTTP status codes. Analytics debug output now includes only the event name.

## 3.6.0

### Minor Changes

- 2a9ade6: Add short-lived AI access token support (`getAccessToken`) for direct browser streaming and gated AI routes:

  - Support `createClient({ getAccessToken })` and `createClient(apiKey, { getAccessToken })` with in-memory token caching, single-flight refresh deduplication, proactive refresh before expiry, and a single retry on HTTP 401 across `chat`, `search`, `recommendations`, `listConversations`, `getConversation`, `deleteConversation`, and `voice.createSession`.
  - Add `bold.ai.createAccessToken({ viewer, access, ttlSeconds? })` for server-side token minting (`POST /api/v1/ai/tokens`).
  - Add `bold.ai.deleteConversation(conversationId, options?)`, `bold.ai.clearAccessToken()`, `bold.ai.refreshAccessToken()`, and the `isAccessScopeChangedError(error)` type guard for `409 ai_access_scope_changed`.
  - Route `bold.ai.listConversations({ limit?, offset? })` to token-scoped `GET /api/v1/ai/chat` automatically when `getAccessToken` is configured, without requiring manual `viewer` or `access` query parameters.

## 3.5.0

### Minor Changes

- e19f57d: Add the required `reason: 'unanswered' | 'revisited'` field to `AnsweredConversationStarter`. Render first real answers prominently and revisited topics as quiet starters. Consumers constructing answered starter objects must now include a reason.

## 3.4.0

### Minor Changes

- 67431df: Add an optional viewer UUID or external ID to `conversationStarters.list` to retrieve personalized answered-question starters. Export `AnsweredConversationStarter` and `isAnsweredStarter`, and document rendering card text and starting focused chat.

  Requests without `viewer` and the `collection_ids` encoding are unchanged. `ConversationStarter` is now a union: TypeScript consumers must narrow with `isAnsweredStarter` before accessing variant-specific fields such as `source` or `collectionId`.

## 3.3.1

### Patch Changes

- 2d876ac: 3.3.0 was published without its compiled files and cannot be imported. 3.3.1 is the same code with the build included. Upgrade from 3.3.0 to 3.3.1.

## 3.3.0

### Minor Changes

- 31503da: Add AbortSignal support to AI chat, ask, coach, and search in streaming and JSON modes. Aborting preserves the native AbortError. Exiting stream iteration early now cancels the response body and closes the upstream request.
- 8920e57: Add `bold.ai.listConversations({ viewer, limit, offset })` to list a viewer's AI conversations with typed summaries and pagination. Responses preserve the API's values with camelCase keys.

## 3.2.0

### Minor Changes

- 80543b4: Community reactions now have a type.

  - `posts.react(viewerId, id, { type })` and `comments.react(viewerId, id, { type })` leave a named reaction, for example `love` or `thanks`. The name is yours to choose: Bold keeps no list, so your app decides which reactions it offers and how to draw them. A name is a lowercase letter followed by up to 31 lowercase letters, digits or underscores.
  - A viewer holds one reaction per post or comment. Sending the type they already hold removes it; sending another one changes it.
  - Nothing changes for existing code: `react(viewerId, id)` without a type still toggles a like and sends the same request as before.
  - Reaction summaries add `counts` (per type) and `viewerReaction`, `reactedBy` entries add `reaction`, and the react response adds `reaction` and `counts`.
  - New exported types: `ReactionType`, `ReactionCounts`, `ReactOptions`.

## 3.1.0

### Minor Changes

- 775100d: Add server-only MCP connection handlers for member sign-in and signed access checks, plus methods to list and revoke a member's connections. Includes Web Crypto signature verification, restricted continuation redirects, typed access grants, and framework-independent Request/Response handlers.

## 3.0.0

### Major Changes

- cbbabdd: Add video focus, collection access, viewer context, synthesis and plural collection filters to AI chat requests. Prefer the library chat route when focus is supplied while preserving legacy video-only routing. Type focus, pointers, locked matches and existing library events with camelCase payloads, and preserve opaque citation-map identifiers in streaming and JSON responses.

  Keep AIResponse as an answer interface with required content, usage and sources: Segment[]. Non-streaming chat with synthesize: false returns the separate AIRetrievalResponse type without answer content or synthesis usage.

  Opt-in focus/access answers use AIChatResponse with sources: AISource[] to preserve minimal or nullable source metadata, nullable usage and the server's input/output or prompt/completion token fields without changing legacy non-opt-in JSON answer consumers. SSE events and conversation history also use AISource[]; consumers assuming every source is a Segment must check property presence and nullable fields. Expose optional nullable focus citation title, playback ID/token, slug and canonical/timestamp URLs. Match nullable pointer URLs and expose focus/access metadata in conversation history.

  Breaking TypeScript change: existing SSE and conversation-history consumers can no longer treat every source as a Segment, even without opting into focus/access. Check property presence (for example, 'text' in source) and nullable metadata before rendering; use videoId/timestamp for minimal focus citations, and validate every required field before passing a source to a Segment-only component. Legacy non-opt-in JSON AIResponse consumers retain their required content, usage and Segment[] source contract.

  Add optional viewer, access and focus options to getConversation for verified-access history requests, preserving the existing one-argument open-mode call and explicit empty grants. Expose server code/retryable details on AIAPIError while retaining HTTP status fallbacks. Document open versus gated tenants, server-only credentials, per-request authorization scope, conversation restart requirements and focused playback position.

## 2.5.0

### Minor Changes

- 50c200f: Add `ai.rateMessage` and `ai.clearRating` for assistant answer feedback, with exported `FeedbackReason` and `MessageFeedback` types. Expose optional `messageId` on JSON AI responses and streaming completion events.

## 2.4.1

### Patch Changes

- a3c7b2e: Document that `community.posts.setPinned` should be given a community moderation key through the `adminApiKey` option. That key can only pin and unpin posts, so it can stay in your server's environment. No API changes.

## 2.4.0

### Minor Changes

- afc47c7: Add `community.posts.setPinned(postId, pinned)` for pinning and unpinning community posts. It requires the new server-only `adminApiKey` client option, which is sent as `X-Bold-Admin-Api-Key` on admin operations only. Pinning is idempotent: re-pinning a post keeps its original `pinnedAt`.

## 2.3.0

### Minor Changes

- b3168c3: Add community.search for paginated post and comment search with sorting, author and inclusive UTC date filters, optional viewer context, and camelCase results including Unicode codepoint highlights and parent-thread author identities.

## 2.2.0

### Minor Changes

- 1675a31: Add secure playback fields and standalone streamUrl, muxPlayerProps, and thumbnailUrl helpers for public and signed videos, including token-bearing AI sources. Signed thumbnails use the stored public image and ignore sizing options. Re-fetch videos for fresh playback tokens after their 12-hour lifetime.

## 2.1.0

### Minor Changes

- d33f60a: Document repeatable verification of published voice sessions, including microphone cleanup, cancellation, viewer context, captions, and playback coordination. Link to a standalone browser harness and distinguish synthetic Chromium checks from live-provider and Safari/iPhone acceptance.

  This release updates documentation without changing the SDK runtime or public API.

## 2.0.0

### Major Changes

- 0693dcb: Add community comment editing with `community.comments.update(viewerId, commentId, { content, mentions? })`. Forward mention external IDs on post edits and expose nullable `editedAt` on posts and comments. Requires the Bold community editing API (BOLD-2007).

  Correct the comment-create response type to `CommentThread`, matching the API's nested `reactions` and `author` fields. Reply `parentCommentId` is optional because the API can represent the parent through nesting. Code using the legacy create-response fields should use `reactions.count` and `author` instead.

  Breaking TypeScript migration: handle nullable comment authors and optional reply parent IDs. Comment threads and replies now require `depth` and `updatedAt`, and replies include recursive `replies`; update typed fixtures accordingly. These fields match the backend response.

  Comment update responses contain `replies: []`, even for a parent with existing replies. Preserve the cached subtree or refetch the post after editing rather than replacing the whole thread with the update response.

- 0693dcb: Add opt-in reply-preserving comment deletion with `{ preserveReplies: true }`, and nullable `deletedAt` metadata for comment placeholders. Deleted comments have empty content and a null author; comment and reply author types now include null, so check deletion before accessing author fields. Existing delete calls retain cascading behavior. Requires the Bold reply-preservation API (BOLD-2008).

## 1.30.0

### Minor Changes

- 59b150f: Add optional channel/client metadata to AI chat, ask/coach, and search, plus explicit best-effort trackEngagement for source opens and cumulative playing wall-clock watch time (BOLD-1967, BOLD-1968). Legacy tracking remains unchanged.

## 1.29.0

### Minor Changes

- 658aef4: Add optional requestId for AI chat, ask/coach aliases, and search; searchMode for preview/settled AI search; and interactionId on JSON and message_complete responses (BOLD-1965, BOLD-1966). IDs support analytics deduplication, not response replay or durable persistence acknowledgement.

## 1.28.0

### Minor Changes

- de347b1: Add `VoiceSession.setPlaybackState()` to mute microphone and assistant audio during video playback, preserve the viewer's microphone mute choice, and share the current video position with the voice assistant. Video playback counts as activity without extending the server-granted maximum session duration.

  Type the optional `Settings.account.voice.enabled` capability so frontends can show voice controls only when explicitly enabled, while remaining compatible with older settings responses.

## 1.27.0

### Minor Changes

- 1b56411: Add framework-free `ai.voice.createSession()` browser sessions with microphone and WebRTC lifecycle management, overlapping captions, seekable timestamps, audio levels, mute, cancellation, and server-provided session limits. Export voice types, caption helpers, and structured broker errors; document plain-page and React integrations.

## 1.26.0

### Minor Changes

- 14d7aee: Add conversation starters API with per-collection resolution (`bold.conversationStarters.list`).

## 1.25.0

### Minor Changes

- cd4986a: Expose notification preferences, community mentions, and authenticated push-device registration.

## 1.24.0

### Minor Changes

- 831effd: Expose `travelVerdict` on viewer-session items. The session-management viewer-sessions methods (e.g. `listViewerSessionsByExternalId`) now return `travelVerdict: "impossible_travel" | null` on each session, surfacing Bold's authoritative impossible-travel signal. The new `TravelVerdict` type is exported. It is a label only — no coordinates, IP, distance, or speed — and defaults to `null` when a session is unflagged or the backend predates the field.

## 1.23.0

### Minor Changes

- 265ce21: Forward `clientIp` on `auth.sessions.create`. The new optional `clientIp` field on `AuthSessionCreateData` is sent as `client_ip` in the POST body so server-authoritative integrators can attribute a session to the end-user IP for coarse geo resolution. When omitted, the field is not sent and the backend falls back to the proxy-aware transport IP.

## 1.22.0

### Minor Changes

- 734e5dd: Add server-side session-management helpers for viewer state, device-limit overrides, and viewer exemptions.
- 22798d8: Add browser-safe auth session methods and server-side session-management helpers for password-sharing prevention.

## 1.21.2

### Patch Changes

- 1d8f317: Internal toolchain modernization: upgrade TypeScript to 6.0 and migrate off the deprecated `baseUrl` compiler option (internal imports are now relative). No changes to the published API, types, or runtime behavior.

## 1.21.1

### Patch Changes

- 10ad949: Bump axios from ^1.3.6 to ^1.18.0 (security and bug fixes). Build toolchain updated internally (tsup 8, @changesets/cli 2.31) with no change to published output.

## 1.21.0

### Minor Changes

- 6742f33: Fix community API types to match the camelCase runtime (BOLD-1577) and add nested comment reactions (BOLD-1580)

  The SDK camelizes every API response at the transport boundary, but since 1.19.0 the community types declared snake_case fields as canonical, so those fields were `undefined` at runtime (e.g. `post.created_at`). All community read types now declare camelCase fields, matching what the SDK actually returns:

  - `Post.created_at` → `createdAt` (the always-undefined snake_case field is removed)
  - `UserSummary.avatar_url` → `avatarUrl`
  - `ReactionSummary.reacted_by` / `viewer_has_reacted` → `reactedBy` / `viewerHasReacted`
  - `CommentSummary.commented_by` → `commentedBy`
  - `Reply.created_at` / `parent_comment_id` → `createdAt` / `parentCommentId`
  - `CommentThread.created_at` → `createdAt`
  - `PaginationMeta.page_size` / `total_entries` / `total_pages` → `pageSize` / `totalEntries` / `totalPages`

  Comments and replies now expose nested reaction state via a new `CommentReactionSummary` type (`{ count, viewerHasReacted? }`): `CommentThread.reactions` and `Reply.reactions`.

- 0c9d184: Add image-upload support to `bold.ai` (chat / ask / coach / search)

  - New `images?: ImageInput[]` parameter on `ChatOptions` and `SearchOptions` — accepts `File`, `Blob`, or pre-encoded `{ type: 'base64', mediaType, data }` items. `ask` and `coach` inherit support via delegation to `chat`.
  - New helpers: `bold.ai.imageFromFile(file)`, `bold.ai.imageFromCanvas(canvas, options?)`, `bold.ai.validateImage(file, limits)`.
  - New `MultimodalCapability` type, exposed on `Account.multimodal?` from `GET /api/v1/settings`.
  - New `image_analysis` SSE event on the typed `AIEvent` union (`{ status: "analyzing" }` and `{ status: "complete", description }`).
  - New typed `AIAPIError` thrown on non-2xx responses from all AI HTTP paths (replaces generic `Error`).

  Wire format for images is snake_case (`{ type: 'base64', media_type, data }`); the SDK handles the rename transparently.

## 1.20.0

### Minor Changes

- bca5144: Add `progress` event type to AI streaming events

  New SSE event `{ type: "progress", stage: string, message: string }` streams between `message_start` and `sources`, providing persona-voiced status updates during AI processing. Stages include `planning`, `searching`, `reading`, and `synthesizing`. Fully backwards-compatible — clients that don't handle it will simply ignore it.

## 1.19.1

### Patch Changes

- d49c344: Fix SSE parser dropping events from multi-line event blocks

  The `parseSSE` function checked if the entire event block started with `data:`, which failed when the server included an `event:` field before the `data:` field. This caused all streaming events except `message_start` to be silently dropped, hanging the stream indefinitely.

  The parser now correctly splits each event block into individual lines and extracts the `data:` line from within the block.

## 1.19.0

### Minor Changes

- d423437: Redesign Community API types to eliminate N+1 queries

  **Breaking changes to Post type:**

  - `viewer` → `author` (creator of the post)
  - `reactionsCount` → `reactions.count`
  - `commentsCount` → `comments.count`
  - `viewerReacted` → `reactions.viewer_has_reacted`
  - `createdAt` → `created_at`

  **New types:**

  - `UserSummary` - minimal profile with `id`, `name`, `avatar_url`
  - `ReactionSummary` - `{ count, reacted_by[], viewer_has_reacted? }`
  - `CommentSummary` - `{ count, commented_by[], items? }`
  - `CommentThread` and `Reply` - structured comment threading
  - `PaginationMeta` and `PaginatedResponse<T>` - page-based pagination

  **Pagination changes:**

  - `posts.list()` now uses `page`/`pageSize` instead of `limit`/`offset`
  - Returns `PaginatedResponse<Post>` with `data[]` and `meta`

  **Benefits:**

  - List endpoint now includes `reacted_by` and `commented_by` arrays (up to 10 users)
  - Enables avatar display without fetching each post individually
  - Consistent object shapes between list and detail views

## 1.18.0

### Minor Changes

- 48d8b40: Add Community API for posts, comments, and reactions

  New `bold.community` namespace with full CRUD operations:

  **Posts:**

  - `bold.community.posts.list(opts?)` - List posts with category/limit/offset filters
  - `bold.community.posts.get(id, viewerId?)` - Get single post with comments
  - `bold.community.posts.create(viewerId, data)` - Create a post (markdown supported)
  - `bold.community.posts.update(viewerId, id, data)` - Update post (owner/admin only)
  - `bold.community.posts.delete(viewerId, id)` - Delete post (owner/admin only)
  - `bold.community.posts.react(viewerId, id)` - Toggle reaction (like/unlike)

  **Comments:**

  - `bold.community.comments.create(viewerId, postId, data)` - Create comment with optional `parentId` for nested replies
  - `bold.community.comments.delete(viewerId, id)` - Delete comment (owner/admin only)
  - `bold.community.comments.react(viewerId, id)` - Toggle reaction

  **New Types:**

  - `Post`, `PostAuthor`, `Comment`, `ReactionResponse`
  - `ListPostsOptions`, `CreatePostData`, `UpdatePostData`, `CreateCommentData`
  - `CommunityAPIError` - Error class for Community API operations

## 1.17.0

### Minor Changes

- 563730d: Add full options support to `videos.list()` for tag, collectionId, viewerId, and page filtering

  **New features:**

  - Filter videos by `tag` and `collectionId` on both endpoints
  - Include watch progress with `viewerId` parameter
  - Access paginated `/videos` endpoint using `page` parameter

  **Usage:**

  ```typescript
  // Latest videos with filters
  await bold.videos.list({ limit: 20, tag: "sales", collectionId: "col_123" });

  // Include viewer watch progress
  await bold.videos.list({ limit: 20, viewerId: "viewer_123" });

  // Paginated index (uses /videos endpoint)
  await bold.videos.list({ page: 2, tag: "sales" });
  ```

  **Breaking:** None. Existing `bold.videos.list()` and `bold.videos.list(12)` calls work unchanged.

## 1.16.0

### Minor Changes

- 06c8abc: Add Viewers API for managing external users and tracking video progress

  New methods on the `viewers` namespace:

  - `viewers.list()` - List all viewers
  - `viewers.get(id)` - Get a viewer by ID
  - `viewers.lookup({ externalId } | { email })` - Find viewer by external ID or email
  - `viewers.create(data)` - Create a new viewer
  - `viewers.update(id, data)` - Update a viewer
  - `viewers.listProgress(viewerId, options?)` - List progress for a viewer
  - `viewers.getProgress(viewerId, videoId)` - Get progress for a video
  - `viewers.saveProgress(viewerId, videoId, data)` - Save/update progress

  Also fixes `camelizeKeys` to preserve user-defined trait keys (e.g., `company_name` stays as-is instead of becoming `companyName`).

## 1.15.2

### Patch Changes

- e35a6d4: Enhanced llms.txt for better AI/LLM consumption

  - Added `{ data: T }` return type pattern to Quick Start examples
  - Documented `ClientOptions` type with all configuration options
  - Added `getConversation()` method to AI Methods section
  - Included complete `AIEvent` union type with all 6 event types
  - Added inline definitions for `Video`, `Segment`, and `Recommendation` types
  - New Error Handling section covering HTTP errors and streaming errors
  - Marked Analytics section as "Browser Only" with usage details
  - Documented that `videos.get(id)` accepts both ID and slug

## 1.15.1

### Patch Changes

- d8a142c: Add `chatDisclaimer` field to Settings type for displaying custom disclaimer text in the chat interface.

## 1.15.0

### Minor Changes

- d7e0675: Add `bold.ai.getConversation(conversationId)` method to fetch conversation history by ID. Returns the full conversation including messages, metadata, and timestamps.

## 1.14.0

### Minor Changes

- 4bfba45: Add Portal analytics and custom redirects support

  - Add `analyticsProvider` and `analyticsId` fields to Portal type for Plausible, GA4, and Fathom integrations
  - Add `customRedirects` field to Portal type for custom redirect configuration
  - Export new types: `AnalyticsProvider`, `CustomRedirect`

## 1.13.0

### Minor Changes

- 4030a6e: Add portal hero configuration and menu item blank property

  - Added `portal.hero` configuration with `type: 'none' | 'custom'` to control hero section display
  - Added `blank` property to `MenuItem` type for opening links in new windows/tabs
  - Updated `MenuItem.icon` to allow `null` values

## 1.12.0

### Minor Changes

- ccd71c9: Add slug field to Video type

## 1.11.1

### Patch Changes

- 0428b78: Add `cited` boolean field to Segment type for stable citation ordering

## 1.11.0

### Minor Changes

- 88c5d1c: Remove deprecated SSE event types and add Segment type

  **Breaking changes to `AIEvent` type:**

  - Remove deprecated event types: `token`, `clarification`, `answer`, `complete`
  - Remove `AnswerMetadata` interface
  - Change `message_complete` event: `sources` field renamed to `citations`, added `responseType: "answer" | "clarification"`

  **New exports:**

  - `Segment` - Primary type for video segments (replaces Source)
  - `Citation` - Semantic alias for Segment (for cited chunks)
  - `Source` - Now a deprecated alias for Segment (kept for backwards compatibility)

  This aligns the SDK with the simplified backend SSE event structure.

## 1.10.0

### Minor Changes

- a9402d1: Add missing SSE event types and fix streaming termination

  - Add `token`, `answer`, and `complete` event types to the `AIEvent` type union
  - Add `AnswerMetadata` interface for answer event metadata
  - Fix AsyncIterable not signaling completion: now terminates on `complete` event in addition to `message_complete` and `error`
  - Add error logging for malformed SSE JSON to aid debugging

## 1.9.0

### Minor Changes

- ff2f021: Transform all API responses to use camelCase (TypeScript/JavaScript convention)

  **Breaking Changes:**

  All response types now use camelCase consistently across the entire SDK:

  - **Videos**: `playback_id` → `playbackId`, `published_at` → `publishedAt`, `stream_url` → `streamUrl`, `meta_data` → `metaData`, `captions_label` → `captionsLabel`, `download_urls` → `downloadUrls`, etc.
  - **Playlists**: `is_private` → `isPrivate`
  - **Settings**: `featured_playlists` → `featuredPlaylists`, `menu_items` → `menuItems`, `theme_config` → `themeConfig`, `ai_avatar` → `aiAvatar`, `logo_url` → `logoUrl`, etc.
  - **Portal/Theme**: `show_chapters` → `showChapters`, `font_body` → `fontBody`, `color_scheme` → `colorScheme`, `css_overrides` → `cssOverrides`, etc.
  - **AI responses**: (already camelCase in v1.8.0)

  **Internal:**

  - Applied `camelizeKeys()` transformation in `fetchers.ts` at the transport boundary
  - Updated all type definitions in `types.ts` to use camelCase

## 1.8.0

### Minor Changes

- 065d7ea: Transform all API responses to use camelCase (TypeScript/JavaScript convention)

  **Breaking Changes:**

  - **All response types now use camelCase** (was snake_case). API responses are transformed at the SDK boundary.
    - `video_id` → `videoId`
    - `timestamp_end` → `timestampEnd`
    - `playback_id` → `playbackId`
    - `input_tokens` → `inputTokens`
    - `conversation_id` → `conversationId`

  **Internal:**

  - Added `camelizeKeys` utility for deep snake_case → camelCase transformation
  - Applied transformation in `jsonRequest()` and `parseSSE()` at the transport boundary

## 1.7.0

### Minor Changes

- e6fb51b: Align SDK with Bold AI API v1 specification

  **Breaking Changes:**

  - Video-scoped chat: pass `videoId` in options instead of as separate arg: `bold.ai.chat({ videoId, prompt })`
  - `Source.timestamp_end` and `Source.playback_id` are now required (were optional)
  - `AIUsage` now uses `input_tokens`/`output_tokens` (was `prompt_tokens`/`completion_tokens`/`total_tokens`)
  - Removed `TopicInput` type - `RecommendationsOptions.topics` now only accepts `string[]`
  - `RecommendationsOptions.context` is now `AIContextMessage[]` (was `string`)

  **New:**

  - `bold.ai.chat(opts)` - Single method for all chat (pass `videoId` to scope to a video)
  - `bold.ai.recommendations(opts)` - AI-powered video recommendations (replaces `recommend`)
  - `ChatOptions.videoId` - Scope chat to a specific video
  - `ChatOptions.currentTime` - Pass current playback position for context

  **Deprecated (still work, will be removed in v2):**

  - `bold.ai.ask()` → use `bold.ai.chat()`
  - `bold.ai.coach()` → use `bold.ai.chat()`
  - `bold.ai.recommend()` → use `bold.ai.recommendations()`
  - `AskOptions` type → use `ChatOptions`
  - `RecommendOptions` type → use `RecommendationsOptions`
  - `RecommendResponse` type → use `RecommendationsResponse`

  **Type Changes:**

  - Added `Source.id` field (chunk identifier)
  - Added `conversation_id` and `video_id` to `message_start` event
  - Added `conversation_id`, `recommendations`, `guidance` to `message_complete` event
  - Simplified `clarification` event to include `content` field
  - Removed legacy event types: `token`, `answer`, `complete`

## 1.6.1

### Patch Changes

- 7aff057: Align SDK with API specification

  - Renamed `synthesize` to `includeGuidance` in `RecommendOptions` to match API
  - Renamed `why` to `reason` in `RecommendationVideo` type to match API response
  - Added `tags` filter to `AskOptions` and `SearchOptions`
  - Added `currentTime` to `ChatOptions` for playback context

## 1.6.0

### Minor Changes

- 71b3437: Add `bold.ai.recommend()` for AI-powered video recommendations

  - New method `bold.ai.recommend({ topics, ...options })` returns personalized video recommendations based on topics
  - Supports both streaming (default) and non-streaming modes
  - Includes AI-generated guidance for learning paths
  - New types: `RecommendOptions`, `RecommendResponse`, `Recommendation`, `RecommendationVideo`, `TopicInput`
  - New `recommendations` event type in `AIEvent` union for streaming responses

## 1.5.1

### Patch Changes

- 21267d9: Fix SSE parsing to process final 'complete' event when stream closes without trailing newline

## 1.5.0

### Minor Changes

- c86e99c: Add conversation context support to AI Search

  - Added `context` parameter to `SearchOptions` for passing conversation history
  - Added `context` field to `AIResponse` for receiving updated conversation context
  - Added `AIContextMessage` type for type-safe context messages
  - Updated README with multi-turn conversation example

  Usage:

  ```typescript
  const first = await bold.ai.search({
    prompt: "How do designers find clients?",
    stream: false,
  });
  const followUp = await bold.ai.search({
    prompt: "What about cold outreach?",
    context: first.context,
    stream: false,
  });
  ```

### Patch Changes

- c961807: Fix AI search SSE stream termination: wait for 'complete' event instead of closing on 'message_complete'

  - Added missing event types to AIEvent union: complete, token, answer
  - Fixed parseSSE to terminate on 'complete' or 'error' events
  - Added optional fields to match backend spec (query, context, response_id)

## 1.4.0

### Minor Changes

- 3b65bbf: Add conversation context support to AI Search

  - Added `context` parameter to `SearchOptions` for passing conversation history
  - Added `context` field to `AIResponse` for receiving updated conversation context
  - Added `AIContextMessage` type for type-safe context messages
  - Updated README with multi-turn conversation example

  Usage:

  ```typescript
  const first = await bold.ai.search({
    prompt: "How do designers find clients?",
    stream: false,
  });
  const followUp = await bold.ai.search({
    prompt: "What about cold outreach?",
    context: first.context,
    stream: false,
  });
  ```

## 1.3.0

### Minor Changes

- 57c4de2: Add missing fields to PortalTheme type: `logo_dark_url` for dark mode logos and `css_overrides` for custom CSS injection.

## 1.2.0

### Minor Changes

- 20f21be: Add consolidated theme fields to PortalTheme type: `header_size`, `layout`, `radius`, `color_scheme`, `light`, and `dark` OKLCH tokens. This aligns the SDK with the updated Settings API where theme configuration is now included directly in `portal.theme`.

## 1.1.1

### Patch Changes

- 7bd10c4: Fix ThemeColors type: changed `accent-foreground` and `muted-foreground` properties to use underscores (`accent_foreground`, `muted_foreground`) to match the API response format

## 1.1.0

### Minor Changes

- 44c1a4f: Simplify ThemeColors type to match new 9-token backend theme system (BOLD-919)

  **ThemeColors changes:**

  - Added: `accent`, `accent-foreground`, `surface`
  - Removed: `card`, `card-foreground`, `destructive`, `destructive-foreground`, `input`, `popover`, `popover-foreground`, `primary`, `primary-foreground`, `secondary`, `secondary-foreground`

  **ThemeConfig changes:**

  - Added: `color_scheme` field (`"toggle" | "light" | "dark"`)

  This aligns the SDK types with the backend's dynamically derived OKLCH theme tokens (BOLD-921).

## 1.0.1

### Patch Changes

- 844d6f1: Add persona and ai_search types to Account settings

  - Added `Persona` type (discriminated union based on `enabled` flag)
  - Added `AccountAISearch` type with `enabled` boolean
  - Updated `Account` type to include `ai_search` and `persona` fields

## 1.0.0

### Major Changes

- 8afb7b3: Breaking: Unified AI API

  - New methods: `bold.ai.ask()`, `bold.ai.search()`, `bold.ai.chat(videoId, opts)`
  - `bold.ai.coach()` is now an alias for `bold.ai.ask()`
  - New parameter: `prompt` replaces `message`
  - New parameter: `stream` (boolean, default: true) for non-streaming responses
  - New event types: `message_start`, `text_delta`, `sources`, `message_complete`
  - New types: `AIEvent`, `AIResponse`, `Source`, `AIUsage`, `SearchOptions`, `ChatOptions`
  - Removed: `CoachEvent`, `Citation`, `Usage`, `CoachOptions` (old `AskOptions`)

## 0.9.0

### Minor Changes

- fa0d80f: refactor: Align Citation type with backend Video schema

  **BREAKING CHANGE**: The `Citation` interface has been restructured to match the backend API changes.

  **Before:**

  ```typescript
  interface Citation {
    video_id: string;
    title: string;
    timestamp_ms: number;
    text: string;
  }
  ```

  **After:**

  ```typescript
  interface Citation {
    video: Pick<Video, "internal_id" | "title" | "playback_id">;
    start_ms: number;
    end_ms: number;
    text: string;
  }
  ```

  Migration:

  - `citation.video_id` → `citation.video.internal_id`
  - `citation.title` → `citation.video.title`
  - `citation.timestamp_ms` → `citation.start_ms`
  - New: `citation.video.playback_id` and `citation.end_ms`

## 0.8.2

### Patch Changes

- e8876a9: Fix release workflow to build dist files before publishing

## 0.8.1

### Patch Changes

- c643c04: Fix missing compiled dist files in published package

## 0.8.0

### Minor Changes

- b0c770d: Add streaming AI endpoints

  - `bold.ai.coach()` - Library-wide RAG assistant with conversation support
  - `bold.ai.ask()` - Video-specific Q&A

  Both return `AsyncIterable<CoachEvent>` for type-safe streaming. New types: `CoachEvent`, `CoachOptions`, `AskOptions`, `Citation`, `Usage`.

  Also includes:

  - Custom headers support via `createClient(key, { headers })`
  - Exported `DEFAULT_API_BASE_URL` constant

## 0.7.1

### Patch Changes

- Fix: Add thoughts directory to .npmignore to prevent publishing internal planning files

## 0.7.0

### Minor Changes

- Add `color_scheme` field to Portal type (BOLD-759)

  Added optional `color_scheme` field to the Portal type to support theme configuration:

  - `'toggle'`: Show theme toggle, allow user to switch between light/dark
  - `'light'`: Force light mode, hide theme toggle
  - `'dark'`: Force dark mode, hide theme toggle

  This field is already returned by the API and consumed by the Next.js starter. The type definition now matches the API response.

## 0.6.1

### Patch Changes

- Fix missing compiled dist files in published package by adding .npmignore

## 0.6.0

### Minor Changes

- Add complete type definitions for Settings and Video API responses

  **Settings updates:**

  - Add `portal` object with display, layout, navigation, and theme settings
  - Add `portal.navigation.show_header` field (BOLD-687)
  - Add `account` object with nested AI configuration
  - Add top-level fields: `favicon_url`, `logo_dark_url`, `logo_url`, `version`
  - Add `theme_config` with dark/light theme definitions
  - Expand `meta_data` to include `social_graph_image_url`
  - Maintain backward compatibility with flat AI fields

  **Video updates:**

  - Add missing fields: `chapters`, `attachments`, `download_urls`, `transcript`
  - Add `internal_id`, `playback_speed`, `subtitles`, `tags`, `cta`
  - Fix `meta_data` type from array to object
  - Replace incorrect `transcription` field with correct `transcript` field
  - Mark optional fields appropriately

## 0.5.0

### Minor Changes

- 111cb8f: feat: add ai_greeting property to Settings type

  Added optional ai_greeting property to the Settings type to allow customization of the AI assistant's greeting message. This maintains backward compatibility while enabling users to override the default greeting.

  Resolves #2

## 0.4.3

### Patch Changes

- New `has_ai` field to settings
