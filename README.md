# @boldvideo/bold-js

**The JavaScript SDK for [Bold](https://www.boldvideo.com).** Build your own site or app on your Bold library: videos and playlists, answers from everything you've recorded with the minute it was said, community, member sign-in and analytics.

[![npm](https://img.shields.io/npm/v/@boldvideo/bold-js?style=flat-square)](https://www.npmjs.com/package/@boldvideo/bold-js)
[![downloads](https://img.shields.io/npm/dt/@boldvideo/bold-js?style=flat-square)](https://www.npmjs.com/package/@boldvideo/bold-js)

Bold hosts every lecture and call you've recorded and answers your members from them, with the minute you said it. This SDK is how your own code talks to it.

[Documentation](https://docs.boldvideo.com) · [boldvideo.com](https://www.boldvideo.com)

## Packages

This repository holds Bold's JavaScript packages. Each is published to npm on its own.

| Package | |
| --- | --- |
| [`@boldvideo/bold-js`](https://www.npmjs.com/package/@boldvideo/bold-js) | The SDK. This README. |
| [`@boldvideo/player`](https://github.com/boldvideo/bold-js/tree/main/packages/player) | The video player for React: chapters, captions, analytics and an automatic MP4 fallback, from one component. |

## Installation

```bash
npm install @boldvideo/bold-js
```

## Quick Start

```typescript
import { createClient } from '@boldvideo/bold-js';

const bold = createClient('your-api-key');

// Fetch videos
const videos = await bold.videos.list();

// AI-powered recommendations
const recs = await bold.ai.recommendations({ 
  topics: ['sales', 'negotiation'],
  stream: false 
});
console.log(recs.guidance);
```

---

## API Reference

### Server requests

Keep the API key on your backend. For video and viewer calls, pass transport
defaults to `createClient` or override them with a final `RequestOptions` argument.
Timeouts apply to each request in milliseconds. Use a signal to cancel the whole
operation. Set `maxRedirects: 0` to reject redirects in Node.

```typescript
const bold = createClient(process.env.BOLD_API_KEY!, { timeout: 8000, maxRedirects: 0 });
const controller = new AbortController();
const video = await bold.videos.get('video-id', { signal: controller.signal });
```

Failures are silent. Video requests retain their HTTP errors and viewer requests
throw `ViewerAPIError` with a status when available. Handle errors in your app
without printing exception objects, headers, signed URLs or viewer data.
`debug: true` only prints legacy analytics event names.

### Videos

```typescript
// List latest videos (default: 12)
const videos = await bold.videos.list();

// With limit (backwards compatible)
const videos = await bold.videos.list(20);

// With filters
const videos = await bold.videos.list({ 
  limit: 20,
  tag: 'sales',
  collectionId: 'col_123',
  viewerId: 'viewer_123'  // Include watch progress
});

// Paginated index (uses /videos endpoint)
const videos = await bold.videos.list({ 
  page: 2,
  tag: 'sales',
  collectionId: 'col_123'
});

// Get a single video by ID or slug
const video = await bold.videos.get('video-id');
const videoBySlug = await bold.videos.get('my-video-slug');

// Search videos
const results = await bold.videos.search('pricing strategies');
```

### Timed captions

```typescript
const captions = await bold.videos.getTranscriptVtt('video-id', { timeout: 14000 });
if (captions.status === 'ready') {
  // captions.data is a WebVTT string, including the original cue timings.
}
```

The transcript endpoint applies video access rules. Only a 404 with code
`transcript_not_ready` returns `{ status: 'pending', data: null }`. Other errors
reject. Check the member's access before serving media or captions, especially
when using a server key that can see private or unpublished material.

### Secure playback

Videos with `playbackPolicy: 'signed'` require a playback token. Bare Mux stream
and image URLs return 403 for these videos. Use the standalone helpers instead
of building Mux URLs by hand:

```typescript
import { createClient, streamUrl, muxPlayerProps, thumbnailUrl } from '@boldvideo/bold-js';

const bold = createClient('YOUR_API_KEY'); // Keep your tenant API key server-side.
const { data: video } = await bold.videos.get('video-id');
const src = streamUrl(video); // For an HLS player.
const playerProps = muxPlayerProps(video); // Spread into <MuxPlayer {...playerProps} />.
const poster = thumbnailUrl(video, { width: 640, height: 360, time: 0, fitMode: 'crop' });
```

`streamUrl` preserves the API's URL, falling back to a Mux HLS URL with any supplied
`playbackToken`. `muxPlayerProps` returns just `{ playbackId }` for public videos;
signed videos also get available playback/storyboard tokens and an explicit poster
from `thumbnail`. `thumbnailUrl` builds a Mux image URL for public videos. For signed
videos it returns the stored public `thumbnail` unchanged and **ignores all options**:
signed Mux images cannot be sized or seeked using query parameters.

The helpers accept `Video`, citations, search sources, recommendations, or your own
object with the needed camelCase fields (`PlaybackSource`). AI sources carrying a
token are treated as signed even without a policy; an explicit public policy takes
precedence for player props and thumbnails. URL helpers return `undefined` when the
required URL, playback ID, or signed thumbnail is missing; player props omit missing
fields. They format supplied data, not validate credentials: a signed video without
a token cannot play via a constructed bare URL. For a source without a thumbnail or
storyboard token, re-fetch the full video to obtain the available fields.

Tokens last **12 hours**. `Video.playbackTokenExpiresAt` is an optional nullable
ISO8601 timestamp. Re-fetch the video with `bold.videos.get()` for fresh tokens;
there is no refresh endpoint or automatic refresh timer. Token fields are null for
public videos. Do not log tokens or tokenized URLs.

### Playlists

```typescript
// List all playlists
const playlists = await bold.playlists.list();

// Get a single playlist with videos
const playlist = await bold.playlists.get('playlist-id');
```

### Settings

```typescript
// Fetch channel settings, menus, and featured playlists
const settings = await bold.settings();

// Access portal hero configuration
if (settings.portal.hero.type === 'custom') {
  // Render custom hero section
}

// Menu items with external link handling
settings.menuItems.forEach(item => {
  // item.blank: true opens in a new window/tab
  // item.isExt: true indicates an external URL
  // item.icon: optional icon path (can be null)
});
```

---

## Viewers API

Manage external users and track their video watch progress. Ideal for course platforms integrating with Bold Video.

### Viewer Management

```typescript
// Use a stable ID from a verified sign-in. Profile values apply only on creation.
const { data: viewer } = await bold.viewers.findOrCreate({
  name: 'John Doe',
  externalId: 'user_123',  // Your platform's user ID
  email: 'john@example.com',
  displayName: 'John',
  notifyEmail: false,
  traits: { plan: 'pro', company_name: 'Acme Inc' }
});

// Look up an existing viewer without creating one
const existing = await bold.viewers.lookup({ externalId: 'user_123' });

// Update viewer
await bold.viewers.update(viewer.id, { 
  traits: { plan: 'enterprise' }  // Note: traits are replaced, not merged
});

// List one page of identities
const { data: viewers, meta } = await bold.viewers.list({ page: 1, pageSize: 20 });
```

`findOrCreate` looks up the external ID, creates on 404 and checks the same
ID once on a 422 race. A duplicate email alone still fails with 422. It preserves
existing profiles and notification choices. Both `create` and `findOrCreate`
accept `displayName`, `firstName`, `lastName`, `avatarUrl`, `notifyEmail` and
`notifyPush`. Use `lookup({ email })` for administrative searches only.

### Progress Tracking

```typescript
// Save progress as video plays (call every 5-10 seconds)
const saved = await bold.viewers.saveProgress(viewerId, videoId, {
  currentTime: 120,  // seconds
  duration: 600      // total video duration
});

// If saved.rateLimited, saved.data is the previous position. Retry the latest position later.

// Get progress for a specific video
const { data: progress } = await bold.viewers.getProgress(viewerId, videoId);
console.log(`${progress.percentage}% complete`);

// List all progress for a viewer (e.g., for a course dashboard)
const { data: records, meta } = await bold.viewers.listProgress(viewerId, {
  collectionId: 'course-collection-id',  // Filter to a course
  completed: false  // Only in-progress videos
});

// On completion, after the first save
await bold.viewers.completeProgress(viewerId, videoId);

// Only when the viewer asks to start over
await bold.viewers.resetProgress(viewerId, videoId);
```

Reaching the duration changes the percentage alone. Completion requires an
existing record and an explicit call. Reset deletes the record and resolves
to `undefined`. A subsequent read returns 404 until a new position is saved.
Read `rateLimited` on your server so the response header is visible.

Completion and reset target the current viewer/video pair. The SDK sends
each command once. Serialize these actions per pair in your backend. After
an ambiguous timeout, read progress again before deciding what to do. Blindly
replaying a command can complete or delete a newer record from another device.

Run `pnpm test:pack` in the SDK repository to install a fresh tarball and exercise
two simulated sign-ins, signed playback, timed text and cross-device resume
against a local HTTP fixture.

---

## Connect your members to Claude or ChatGPT

Bold hosts an MCP server for your video library. Members sign in on your site;
Bold handles OAuth and consent. Add one server route using your existing session
and entitlement lookups:

```typescript
// app/connect/route.ts (Next.js, or any framework using Request/Response)
import { bold } from '@/lib/bold'; // createClient(process.env.BOLD_API_KEY!)
import { currentMember, accessFor } from '@/lib/members'; // Your own functions

export const { GET, POST } = bold.mcp.connect({
  signingSecret: process.env.BOLD_CONNECT_SIGNING_SECRET!,
  viewer: async (req) => (await currentMember(req))?.id,
  access: async (memberId) => accessFor(memberId),
  signIn: '/login',
});
```

1. A member opens `GET /connect?request=<id>` in their browser.
2. `viewer(req)` reads your session; an anonymous member goes to `/login` with a local `return_to` path and query.
3. `access(memberId)` supplies current collection grants; the SDK sends them to Bold and redirects to consent.
4. About once an hour, Bold sends a signed `POST /connect` to check that member's access again.
5. The SDK verifies the signature, calls `access` again, and returns updated grants or 404 to withdraw access.

**Keep both secrets on your server.** `BOLD_API_KEY` must be a server-only key issued
for this purpose, with verified AI access. `BOLD_CONNECT_SIGNING_SECRET` is copied
from Bold. Configure your route's public URL with Bold; it must accept POST checks
without requiring a browser session. Never expose either secret in client bundles.
Apply a request-body size limit at your server or proxy; access checks contain only
two IDs, and the SDK buffers the raw body to authenticate it.
`connect()` throws in a browser. It also throws for a missing signing secret when
`NODE_ENV=development`; elsewhere both handlers return 503 until configured.

The member must already exist as a Bold viewer, with your member ID as their
`externalId` (see [Viewers API](#viewers-api)). This helper does not create or sync
viewers. The POST lookup uses `external_id` when non-null, otherwise `viewer_id`.
If you need both IDs, accept `access(memberId, context)`; POST supplies
`{ viewerId, externalId }`, with a missing external ID normalized to `null`.
GET has no context argument. Callbacks can be synchronous or asynchronous.

Return `McpAccess` (an alias of `ChatAccess`) from your trusted entitlement lookup:

```typescript
return {
  answer: ['owned-collection-id'], // Bold may answer from these collections
  point: ['preview-collection-id'], // Links only, without answers
  mention: [{ collectionId: 'locked-collection-id', offer: 'membership' }],
};
```

Omitted lists mean empty. Returning `{}` keeps the member connected with nothing
to see. Return `null` or `undefined` to deny a new connection (403) or withdraw an
existing one (404). Throw on temporary lookup failures: POST returns 500, so Bold
can retain the last answer temporarily rather than revoke access. Derive grants
from your own data, never browser input. Make `access` safe to call repeatedly:
valid signed checks can be retried within the five-minute timestamp window.

For custom GET responses, pass `signIn: (req) => Response`, `denied(req)`, or
`onError(error, req)`. `onError` receives a sanitized `McpAPIError` with `status`
and `code`; return a response or nothing to keep the plain-text fallback. POST
does not call these page hooks. Do not log secrets, raw requests, or session data
in callbacks. Your sign-in handler must validate `return_to` as a local path;
custom sign-in callbacks own their redirects. All handler responses use `no-store`.

Continuation redirects require HTTPS and the exact host (including any non-default
port) of `mcpUrl`, default `https://mcp.boldvideo.io`; URL credentials are rejected.
Set `mcpUrl` only from trusted server configuration. Invalid/duplicate request IDs
return 400. Unknown, expired (after ten minutes), or used requests return 404;
feature/key failures return 403 and invalid viewers/grants/collections return 422.
Upstream server, transport, or continuation failures return 502; callback failures
return 500. `viewer_not_found` explains that the member must exist via `bold.viewers`.

Manage connections from an authorized server route, after checking the caller's
permission to manage that member:

```typescript
const connections = await bold.mcp.connections.list(memberId);
// [{ id, status, clientName, clientRedirectHost, connectedAt, lastUsedAt }]
await bold.mcp.connections.revoke(memberId); // Ends all connections for this member
```

`list` returns `McpConnection[]` directly; `revoke` resolves without a value.
Both throw sanitized `McpAPIError` on failure. `McpConnectOptions`, `McpAccess`,
`McpViewerContext`, and `McpConnection` are exported types. Requires Node 20+ or
an edge runtime with Web Crypto and web-standard `Request`/`Response`.

---

## Notification Preferences

Read or partially update a viewer's email and push notification channels with
the tenant API-key client:

```typescript
const preferences = await bold.notifications.getPreferences('viewer-uuid');
console.log(preferences.channels.email, preferences.channels.push);

// Only push is changed; the existing email preference is preserved.
await bold.notifications.updatePreferences('viewer-uuid', {
  channels: { push: true }
});
```

---

## Session Management

Use BOLD Session Management as a headless password-sharing prevention layer.
Your app still owns login, membership, product access, and staff/admin checks.
Call BOLD only after your app has decided the viewer may access protected
content.

### Runtime Sessions

Runtime session calls use the customer's upstream JWT, not a BOLD API key. This
factory is safe for browser/native runtime code when the upstream JWT is already
available to that runtime.

```typescript
import { createAuthClient } from '@boldvideo/bold-js';

const auth = createAuthClient({
  tenantSlug: 'your-account',
  upstreamJwt: memberJwt
});

const result = await auth.sessions.create({
  deviceId: browserDeviceId,
  platform: 'web',
  userAgent: navigator.userAgent
});

let sessionId: string | undefined;

if ('challengeRequired' in result) {
  // Show an email-code challenge UI, then verify the code.
  const verified = await auth.challenges.verify(result.challengeId, '123456');
  sessionId = verified.sessionId ?? undefined;
} else if (result.sessionId) {
  sessionId = result.sessionId;
}

if (sessionId) {
  localStorage.setItem('bold_session_id', sessionId);
}

if (sessionId) {
  // Register the session for push notifications.
  await auth.notifications.registerDevice(sessionId, {
    provider: 'expo', // 'expo' | 'fcm' | 'apns'
    token: expoPushToken
  });

  const verification = await auth.sessions.verify(sessionId);
  if (!verification.valid) {
    // session_not_found, session_revoked, or session_expired
  }
}
```

For refreshed JWTs, pass an override per call:

```typescript
await auth.sessions.verify(sessionId, { upstreamJwt: freshJwt });
```

Viewer self-management methods require policy support:

```typescript
const { data: sessions } = await auth.sessions.list();
await auth.sessions.revoke(sessionId);
await auth.sessions.revokeOthers(currentSessionId);
```

When Session Management is not available for the account, device registration
returns a typed error:

```typescript
import { SessionManagementUnavailableError } from '@boldvideo/bold-js';

try {
  await auth.notifications.registerDevice(sessionId, {
    provider: 'fcm',
    token: fcmToken
  });
} catch (error) {
  if (error instanceof SessionManagementUnavailableError) {
    console.log(error.status, error.code, error.retryable);
  }
}
```

### Server-Side Session Management

Customer servers can inspect BOLD device state, revoke sessions, and manage
per-viewer device-limit overrides or exemptions by upstream external ID using
the normal BOLD tenant API key. Keep this API key server-side. Do not put a
BOLD tenant key or admin key in browser code.

```typescript
import { createClient } from '@boldvideo/bold-js';

const bold = createClient(process.env.BOLD_TENANT_API_KEY!);

const { data: state } =
  await bold.sessionManagement.getViewerSessionManagementStateByExternalId(
    outsetaPersonUid
  );

if (state.canUpdateDeviceLimitOverride) {
  await bold.sessionManagement.setViewerDeviceLimitOverrideByExternalId(
    outsetaPersonUid,
    5
  );

  await bold.sessionManagement.clearViewerDeviceLimitOverrideByExternalId(
    outsetaPersonUid
  );
}

if (state.canUpdateSessionManagementExemption) {
  await bold.sessionManagement.setViewerSessionManagementExemptionByExternalId(
    outsetaPersonUid,
    true
  );
}

const { data: sessions } =
  await bold.sessionManagement.listViewerSessionsByExternalId(outsetaPersonUid);

for (const session of sessions) {
  if (session.travelVerdict === 'impossible_travel') {
    // Bold flagged this sign-in as physically implausible.
  }
}

await bold.sessionManagement.revokeAllViewerSessionsByExternalId(
  outsetaPersonUid,
  { reason: 'outseta:membership_changed' }
);
```

`setViewerDeviceLimitOverrideByExternalId` requires a positive safe integer.
Use `clearViewerDeviceLimitOverrideByExternalId` for explicit clearing.

Each session item carries `travelVerdict: 'impossible_travel' | null` — Bold's
authoritative impossible-travel signal, exposed by these admin-scoped
session-management methods. It is a **label only**: the SDK never returns
coordinates, the raw IP, or derived distance/speed. It is `null` when the
sign-in was not flagged (and for backends that predate the field).

The server-side session-management methods cannot update JWT config, account
feature flags, session TTL, or email template setup. Those remain BOLD operator
controls.

---

## Community API

Build community features with posts, comments, and reactions. All write operations require a `viewerId` (the viewer performing the action).

### Posts

```typescript
// List posts (optionally filter by category)
const { data: posts } = await bold.community.posts.list({ 
  category: 'announcements',
  limit: 20,
  offset: 0,
  viewerId: 'viewer-uuid'  // Include viewerReacted in response
});

// Get a single post with comments
const { data: post } = await bold.community.posts.get('post-id', 'viewer-uuid');

// Create a post and notify viewers by their customer external IDs.
const { data: newPost, mentions } = await bold.community.posts.create('viewer-uuid', {
  content: 'Hello community! **Markdown** supported.',
  category: 'general',
  mentions: ['customer-user-123']
});
console.log(mentions?.skipped); // malformed or unresolved external IDs

// Update a post (owner or admin only)
await bold.community.posts.update('viewer-uuid', 'post-id', {
  content: 'Updated content'
});

// Delete a post (owner or admin only)
await bold.community.posts.delete('viewer-uuid', 'post-id');

// Pin or unpin a post (server only). Use a community moderation key: a
// single-purpose key that can pin and unpin posts and nothing else, so it is
// safe to keep in your server's environment. Ask Bold support to issue one.
// Check that the acting member may moderate first; authorship is not enough.
const admin = createClient(process.env.BOLD_API_KEY, {
  adminApiKey: process.env.BOLD_COMMUNITY_MODERATION_KEY,
});
const { data: pinned } = await admin.community.posts.setPinned('post-id', true);
console.log(pinned.pinned, pinned.pinnedAt); // re-pinning keeps the original pinnedAt
await admin.community.posts.setPinned('post-id', false);

// React to a post. A viewer holds one reaction per post or comment.
// The type is any name your app chooses (lowercase, e.g. 'love', 'thanks').
// Bold stores the name; your app decides which names it offers and how to draw them.
const reaction = await bold.community.posts.react('viewer-uuid', 'post-id', { type: 'love' });
console.log(reaction.reacted, reaction.reaction, reaction.reactionsCount, reaction.counts);
// - the same type again removes it; a different type changes it
// - without a type, the call toggles a like
await bold.community.posts.react('viewer-uuid', 'post-id');
```

### Comments

```typescript
// Create a comment on a post
const { data: comment } = await bold.community.comments.create(
  'viewer-uuid',
  'post-id',
  { content: 'Great post!', mentions: ['customer-user-456'] }
);

// Reply to a comment (nested)
const { data: reply } = await bold.community.comments.create(
  'viewer-uuid',
  'post-id',
  { content: 'I agree!', parentId: 'parent-comment-id' }
);

// Delete a comment (owner or admin only)
await bold.community.comments.delete('viewer-uuid', 'comment-id');

// React to a comment (same options as posts.react)
const reaction = await bold.community.comments.react('viewer-uuid', 'comment-id', { type: 'thanks' });

// Read nested reaction state on comments/replies
// (viewerId enables viewerHasReacted and viewerReaction)
const { data: post } = await bold.community.posts.get('post-id', 'viewer-uuid');
console.log(post.reactions.counts);        // e.g. { like: 3, love: 2 }; sums to reactions.count
console.log(post.reactions.viewerReaction); // 'love' | null
console.log(post.reactions.reactedBy[0]?.reaction); // what that viewer left
for (const thread of post.comments.items ?? []) {
  console.log(thread.createdAt, thread.reactions.count, thread.reactions.counts, thread.reactions.viewerReaction);
}
```

### Mention Inbox

```typescript
const { data: mentionItems, meta } = await bold.community.mentions.list(
  'viewer-uuid',
  { page: 1, pageSize: 20 }
);

const { data: unread } =
  await bold.community.mentions.unreadCount('viewer-uuid');

await bold.community.mentions.markRead('viewer-uuid', {
  ids: mentionItems.map((mention) => mention.id)
});

// Or mark every unread mention as read.
await bold.community.mentions.markRead('viewer-uuid', { all: true });
```

The optional `mentions` result is returned on post/comment creation only when
the request included a `mentions` array. Bold processes at most 25 supplied
external IDs; malformed, unresolved, or beyond-cap IDs appear in `skipped`,
while duplicates and self-mentions are omitted silently. A skipped ID never
fails content creation.

Mention `excerpt` values are plain, unsanitized content. Escape or sanitize
them before rendering as HTML.

---

## AI Methods

Chat, search, and recommendations support both streaming (default) and non-streaming modes.

### Voice sessions

Talk to a single video without managing WebRTC, microphone tracks, or caption fragments.
Voice requires the account's AI and voice features, a video transcript, and a browser
with microphone permission in a secure context (HTTPS, or localhost for development).
The factory is synchronous and safe to call during server rendering; only `start()`
uses browser APIs. No framework or additional dependencies are required.

For an operator-only page that tests an exact published npm release, see the
[voice acceptance harness](https://github.com/boldvideo/bold-js/tree/main/docs/voice).
Its documented synthetic checks do not establish real-provider or Safari/iPhone acceptance.

Use the account settings to decide whether to show voice controls. Missing or false
values keep voice hidden; the broker still enforces access when a session starts.

```typescript
const settings = await bold.settings();
const voiceEnabled = settings.data.account.voice?.enabled === true;
```

```typescript
const session = bold.ai.voice.createSession({
  videoId: 'lesson-slug',
  viewer: 'customer-123', // Optional viewer UUID or external ID
  onStatus: (status) => { statusLabel.textContent = status; },
  onCaptions: (turns) => {
    // Each turn has a stable id, speaker ('user' or 'assistant'), text,
    // startedAt/updatedAt in milliseconds, and seekable timestamp segments.
    captions.textContent = turns.map(turn => `${turn.speaker}: ${turn.text}`).join('\n');
  },
  onEnded: (reason) => console.log('Voice ended:', reason),
  onError: (error) => { errorLabel.textContent = error.message; },
});

// Start directly from a user gesture. Handle rejection even when using onError.
startButton.onclick = () => { void session.start().catch(() => {}); };
muteButton.onclick = () => session.setMuted(!session.muted);
endButton.onclick = () => { void session.end(); };

// Optional animation-frame polling: normalized RMS amplitudes, not volume settings.
const { input, output } = session.getAudioLevels();

// In your component unmount / video replacement callback, call session.dispose().
```

`createSession(options)` returns a **single-use** `VoiceSession`. Create a new handle
to reconnect. The broker request happens inside `start()`, after microphone permission
and SDP negotiation; callers do not supply SDP. Optional `viewerProfile` accepts a
string or an object of string, number, and boolean values, forwarded without changing
its keys. Viewer profiles require the account's viewers feature.

- Readonly state: `status`, `sessionId` (null until the broker responds), `muted`.
- Statuses: `idle → connecting → live → ending → ended`; remote shutdown may go
  directly to `ended`.
- `start(): Promise<void>` resolves when live, or when cancelled by `end()`/`dispose()`.
  Check `session.status` if subsequent code requires a live connection. Setup failures
  reject and call `onError`. Concurrent starts share one attempt.
- `setMuted(boolean)` disables microphone tracks locally, including when set before start.
- `setPlaybackState({ playing, currentTime })` mutes microphone and assistant audio
  while a video plays, restores the viewer's microphone mute choice when paused,
  and shares the video position with the assistant. Call on play, pause, ended, and
  seeked events (not every timeupdate). `currentTime` must be finite, non-negative
  seconds; context is deduplicated at whole-second precision. Pre-start updates are
  applied to new media immediately; only the latest context is sent when live.
  Calls after ending are ignored. This method does not operate your video player.
- `end(): Promise<void>` stops microphone/audio immediately and waits up to three seconds
  for close acknowledgement. It is idempotent; completion does not confirm final billing.
- `dispose()` silently releases everything immediately, including during setup or end.
  The SDK also disposes on `pagehide`; it cannot detect framework unmounts for you.
- End reasons: `user`, `idle`, `time`, `server`, `connection`, `error`.

Connection setup has a 60-second deadline **after microphone permission**; cancelling
also settles an unresolved permission prompt and stops any microphone tracks granted
later. There are no automatic retries of paid session creation. The SDK enforces the
server's maximum duration and idle limit while the page runs. Audible input/output or
transcript deltas and video playback count as activity; incoming silent audio frames do not.
Pausing the video restarts the idle window; playback never extends the maximum duration. Browser timers
can be throttled or suspended, so backend limits remain authoritative for billing.

Broker failures are `VoiceAPIError` instances with optional `status`, `code`, `retryable`,
`retryAfter` (raw HTTP header), `resetsOn`, and `originalError`. This includes
`voice_allowance_exceeded` (402), `voice_session_limit` (409), and `rate_limited` (429).
Microphone, playback, and WebRTC failures are ordinary `Error` instances. Provider error
events call `onError` but do not automatically end a live session.

**Captions and seek buttons.** Fragments from the same speaker within 1,500ms extend
the same turn, including when speakers overlap. `turn.segments` contains
`{ type: 'text', text }` and `{ type: 'timestamp', text, seconds }` entries. Render a
timestamp as a button whose click sets your video player's `currentTime` to `seconds`.
Both `m:ss` and `h:mm:ss` are supported, including `0:00`. Caption text is untrusted;
use text nodes or your framework's escaped text rendering, not `innerHTML`.
The pure helpers `appendVoiceCaption(turns, speaker, delta, now)` and
`splitVoiceTimestamps(text)` are also exported. The SDK does not control your video
player or inject an app-specific greeting.

If the provider requests a delegation, the SDK responds with a fixed English
transcript-only instruction: “Only this video transcript is available. Answer from it,
or say the video does not cover it.” This protocol response is also sent in non-English
sessions; `VoiceSessionOptions` does not expose language or instruction overrides.

**React cleanup.** Keep the handle in a ref, create it in an effect, and start it from
a click handler. Create a fresh handle for each mount/video (including Strict Mode's
effect replay); do not start microphone capture in an effect.

```tsx
const voiceRef = useRef<VoiceSession | null>(null);

useEffect(() => {
  const session = bold.ai.voice.createSession({
    videoId,
    onStatus: setStatus,
    onCaptions: setCaptions, // useState<readonly VoiceCaptionTurn[]>([])
    onError: (error) => setError(error.message),
  });
  voiceRef.current = session;
  return () => {
    session.dispose();
    voiceRef.current = null;
  };
}, [bold, videoId]); // Keep the bold client stable across renders.

// In a button handler:
const startVoice = () => { void voiceRef.current?.start().catch(() => {}); };
```

Import `VoiceSession` and `VoiceCaptionTurn` as types from `@boldvideo/bold-js`, and
React hooks from `react`. Reset your displayed status/captions on video changes as needed.

### Chat

Library-wide conversational AI for deep Q&A across your entire video library.

```typescript
// Streaming (default)
const stream = await bold.ai.chat({ prompt: 'How do I price my SaaS?' });

for await (const event of stream) {
  if (event.type === 'text_delta') process.stdout.write(event.delta);
  if (event.type === 'sources') console.log('Sources:', event.sources);
}

// Non-streaming
const response = await bold.ai.chat({ 
  prompt: 'What are the best closing techniques?',
  stream: false 
});
console.log(response.content);
```

**Options:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `prompt` | `string` | The user's question (required) |
| `focus` | `{ videoId: string; currentTime?: number }` | Answer from this video first, then widen to the library on a miss |
| `stream` | `boolean` | `true` (default) for SSE, `false` for JSON |
| `signal` | `AbortSignal` | Cancel the HTTP request and response body |
| `synthesize` | `boolean` | `true` (default); `false` returns library retrieval results without synthesis |
| `conversationId` | `string` | Pass to continue existing conversation |
| `collectionId` | `string` | Filter to a specific collection |
| `collectionIds` | `string[]` | Legacy library answer allow-list when `access` is omitted |
| `access` | `ChatAccess` | Advanced: explicit collection grants from a trusted server (see below) |
| `viewer` | `string` | Optional in open mode; gated chat/history require a resolved viewer. Identity/context, not authentication or proof of purchases |
| `viewerProfile` | `string \| Record<string, string \| number \| boolean>` | Optional viewer context |
| `tags` | `string[]` | Filter by tags |
| `videoId` | `string` | Deprecated: legacy video-only route; use `focus` for video-first library chat |
| `currentTime` | `number` | Legacy playback position in seconds (top-level `videoId` without `focus`); ignored when `focus` is present—use `focus.currentTime` |

#### Stopping an answer

Pass a signal to cancel `chat`, `ask`, `coach`, or `search`, in streaming or JSON mode.
On a server, you can pass the incoming request's signal to stop the upstream request when it aborts.

```typescript
const controller = new AbortController();
// Call controller.abort() from your Stop handler or page cleanup.
try {
  const stream = await bold.ai.chat({ prompt: 'Explain pricing', signal: controller.signal });
  for await (const event of stream) {
    if (event.type === 'text_delta') console.log(event.delta);
  }
} catch (error) {
  if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
}
```

`controller.abort()` rejects pending requests/reads with the native `AbortError`, not `AIAPIError`.
Breaking out of `for await` (or returning after an event) also cancels the response body, without throwing.
Use the signal to cancel before iteration starts or while a read is pending.

### Video focus and collection access

Start with just the question and the current video's `videoId`:

```typescript
const stream = await bold.ai.chat({
  prompt: 'What is the main idea here?',
  focus: { videoId },
});

for await (const event of stream) {
  if (event.type === 'text_delta') process.stdout.write(event.delta);
}
```

Streaming and synthesis are on by default (`stream: true`, `synthesize: true`).
With `focus`, chat answers from that video first. If the video does not cover the
question, it widens directly to the library without asking a clarification question.
`focus.currentTime` is optional; add it in seconds when playback position matters.
Top-level `currentTime` is ignored whenever `focus` is present, even if top-level
`videoId` is also supplied. Focused requests must use `focus.currentTime`.
The focus video must still pass its own video authorization gate.

In open mode (the default), without `focus` or legacy `videoId`, chat uses normal library Q&A. Omitting `access`
uses the whole public, published, ready library, subject to legacy collection filters
(`collectionId`/`collectionIds`). This default is not a gated-product entitlement policy.
Focus always selects `/ai/chat`, even when top-level `videoId` is also set;
`videoId` alone keeps its legacy video-only route.

To continue, keep the returned `conversationId` and send the **current** `focus` and,
if used, `access` on every turn. They are per-turn inputs, not sticky conversation
settings. In open mode, a later turn can change or omit them. Gated conversations
instead require the same bound grants and focus video, as described below.

#### Advanced: collection access (trusted server)

For gated products, send explicit collection grants derived by a trusted server
from your entitlement checks. Access is a caller assertion: Bold does not validate
it against `viewer`. Do not accept grant lists directly from untrusted viewer input.
Use real collection IDs from that trusted integration:

```typescript
const stream = await bold.ai.chat({
  prompt: 'Where else can I learn about this?',
  focus: { videoId, currentTime: 312 },
  access: {
    answer: [answerCollectionId],
    point: [pointCollectionId],
    mention: [{ collectionId: lockedCollectionId, offer: 'membership' }],
  },
});

for await (const event of stream) {
  if (event.type === 'text_delta') process.stdout.write(event.delta);
  if (event.type === 'scope' && event.widenedFrom === 'focus') {
    console.log('Looked beyond this lesson:', event.answeredFrom);
  }
  if (event.type === 'pointers') {
    for (const pointer of event.pointers) console.log(pointer.title, pointer.canonicalUrl, pointer.moments);
  }
  if (event.type === 'locked_matches') {
    // Resolve the opaque offer key in your own UI; Bold supplies no price or checkout URL.
    for (const match of event.lockedMatches) console.log(match.offer, match.videoCount, match.titles);
  }
}
```

- `access.answer` permits answers from those collections. `point` permits links
  and moments, not answers. `mention` permits locked-match titles/counts, not transcript text.
- With `access` present, omitted or empty lists mean **none**, and `collectionIds`
  is ignored by the server. For example, `access: {}` grants no collection access.
  With `access` absent, absent or empty `collectionIds` means the whole public,
  published, ready library, subject to other legacy filters. Collection grants do
  not bypass the focus video's authorization gate.
- The server accepts at most 200 entries per list; optional offer keys are 1–64 characters.
  Overlapping permissions resolve as `answer` > `point` > `mention`.
- Answers and pointers end resolution; locked-match offers are not appended after
  an answer or pointers. Resolve an opaque offer key in your own UI, not as a price
  or checkout URL supplied by Bold.

#### Gated tenants: Require verified AI access

The tenant-level **Require verified AI access** setting in Mission Control is off
by default and takes effect only when deliberately enabled. For gated chat, create
a **fresh server-only key** with the `verified_ai_access` capability. Existing,
browser and private keys do not automatically qualify. Never expose this key to a browser.

Your trusted server must check the viewer's purchases and permission to access the
focus video before supplying grants. Neither `viewer` nor an API credential proves
purchases. Gated creation, continuation and history require a resolved viewer and
explicit `access` on every request, including `access: {}` for focus-only access:

```typescript
// Server only: these values come from your verified identity/entitlement checks.
const serverBold = createClient(verifiedAiAccessKey);
const focus = { videoId };
const access = {}; // No library grants; the focus video still needs authorization.
const answer = await serverBold.ai.chat({
  prompt: 'What is the main idea here?',
  viewer, focus, access, stream: false,
});

if (answer.conversationId) {
  const history = await serverBold.ai.getConversation(answer.conversationId, {
    viewer, access, focus,
  });
  console.log(history.messages);
}
```

The server binds a conversation to its tenant/viewer and a digest of normalized
collection grants plus the focus video ID, not `focus.currentTime`. Continue with
the same `conversationId`, viewer and scope; playback time may change. Changed
grants or a changed/dropped focus video require a **new conversation**: omit
`conversationId` on the next chat request after rechecking entitlements. Do not
retry the old conversation or silently broaden access to work around rejection.

Unbound older conversations are unavailable while gated. Bound conversations
remain protected even after the setting is disabled. For direct browser streaming
without proxying SSE through your backend, mint short-lived signed AI access tokens
(`bat_...`) on your server and pass `getAccessToken` to `createClient`:

```typescript
// Server endpoint (e.g. GET /api/bold-token) — keep the verified-access key server-side.
const serverBold = createClient(process.env.BOLD_VERIFIED_AI_KEY!);
const token = await serverBold.ai.createAccessToken({
  viewer: session.user.id,
  access: {
    answer: ownedCourseCollections,
    point: secondaryOwnedCollections,
    mention: [{ collectionId: lockedCollectionId, offer: 'pro-membership' }],
  },
  ttlSeconds: 1800, // 60–3600s, defaults to 1800s
});
// Return { token: token.token, expiresAt: token.expiresAt } with Cache-Control: private, no-store
```

```typescript
// Browser client — streams directly from Bold with automatic caching, proactive
// refresh before expiry, and a single retry on HTTP 401.
import { createClient, isAccessScopeChangedError } from '@boldvideo/bold-js';

const bold = createClient({
  getAccessToken: async () => {
    const res = await fetch('/api/bold-token');
    return res.json(); // accepts { token, expiresAt }, { token, expires_at }, or a token string
  },
});

// Direct streaming chat, history, deletion, search, recommendations, and voice:
const page = await bold.ai.listConversations({ limit: 20 });
const history = await bold.ai.getConversation(conversationId);
await bold.ai.deleteConversation(conversationId);

try {
  const stream = await bold.ai.chat({ prompt, conversationId, focus: { videoId } });
  for await (const event of stream) {
    if (event.type === 'text_delta') appendText(event.delta);
    if (event.type === 'pointers') setPointers(event.pointers);
    if (event.type === 'locked_matches') setLockedMatches(event.lockedMatches);
  }
} catch (error) {
  if (isAccessScopeChangedError(error)) {
    // Viewer entitlements changed — start a fresh conversation seamlessly.
    await bold.ai.refreshAccessToken();
    const freshStream = await bold.ai.chat({ prompt, focus: { videoId } });
  }
}

// Clear cached token on sign-out or entitlement change:
bold.ai.clearAccessToken();
```

You can also pass `getAccessToken` alongside a public API key (`createClient(publicApiKey, { getAccessToken })`) so videos/playlists use your public key while all `bold.ai.*` calls authenticate with short-lived `bat_` tokens.

With a `bat_` token, `chat`, `listConversations`, `getConversation`, `deleteConversation`, `search`, `recommendations`, and `voice.createSession` all work directly while gated, strictly bounded to the token's `access` grants. Without a `bat_` token, non-chat routes remain unavailable while gated (`403 verified_ai_route_unsupported`). Cross-conversation memory is not used while gated.

**Handling gate failures.** Rejections arrive as JSON before an SSE stream starts,
so catch the awaited `chat`/`getConversation` call. `AIAPIError` exposes optional
`status`, `code` and `retryable`; its message includes the server's explanation.
Gate errors have `retryable: false`. The SDK does not automatically retry or switch
to an open endpoint. Non-JSON failures retain the HTTP status/message fallback.

| HTTP | Code | Action |
|------|------|--------|
| 403 | `verified_ai_access_required` | Use a fresh server-only verified-access key; do not move the call to a browser |
| 400 | `ai_access_required` | Send explicit grants, including `{}` for no library grants |
| 409 | `ai_access_scope_changed` | Recheck entitlements and start a new conversation with the current viewer/access/focus |
| 400 | `viewer_required` | Supply a viewer that the server can resolve |
| 404 | `viewer_not_found`, `conversation_not_found`, `video_not_found` | Check the identity, tenant and requested resource; do not broaden access on failure |
| 400 | `invalid_access`, `invalid_focus` | Correct the request shape |
| 403 | `verified_ai_route_unsupported` | Use unified chat with focus instead of an unsupported gated route |
| 503 | `ai_access_unavailable` | Access policy could not be verified; fail closed, without an open-mode fallback |

#### Response contracts and rendering

- `viewer` is a viewer UUID or external ID. `viewerProfile` accepts a string or
  an object of string, number and boolean values. `synthesize` optionally controls
  library synthesis; the SDK preserves `false` as well as `true`. With `false`,
  JSON (`AIRetrievalResponse`) and SSE `message_complete` return
  `responseType: 'retrieval'`, sources, confidence and metadata, without answer
  content or synthesis usage. Without `focus`/`access`, JSON calls with omitted or
  `true` synthesis retain `AIResponse`, an interface with required `content` and
  `usage` and `sources: Segment[]`. Opt-in `focus`/`access` answers use `AIChatResponse`: content remains a
  string, but `usage` can be null for pointers/locked matches. `AIChatUsage` is
  either `{ inputTokens, outputTokens }` or `{ promptTokens, completionTokens,
  totalCost? }`, matching the server fields without inventing totals. Check null
  and the field names before displaying usage, including on SSE terminal events.
  With a dynamic synthesis boolean, also narrow by `responseType` before reading content.
- `progress` includes `reading` and `widening` and an optional `scope` of `focus`
  or `library`. Render **unknown stages as a generic working state**.
- `scope.answeredFrom` is `focus`, `library` or `none`. Render a library scope line
  when widened; pointers link to owned content, while locked matches use your offer UI.
  JSON responses and `message_complete` also expose `scope`, `pointers`, and `lockedMatches`.
  Conversation messages retain these fields and user-message `focus` when present.
  Pointer `canonicalUrl` and moment `timestampUrl` may be null without a portal URL.
- Event type strings remain snake_case (`citation_map`, `locked_matches`), while
  payload properties are camelCase (`citationMap`, `lockedMatches`). Citation-map
  entry keys are opaque: look up `[c_a1b2]` using `citationMap['c_a1b2']` unchanged.
  The `citation_map` event maps IDs to source metadata; the final `answer` event
  maps IDs to zero-based indices into its sources array. These are different maps;
  neither is included in `message_complete` or the JSON answer response.
  Opt-in JSON answers, SSE events and conversation history use `AISource[]`, not
  `Segment[]`: focus sources may contain only `videoId` and `timestamp`, and library
  metadata such as `title` and `playbackId` may be null. Enriched focus citations
  expose optional `title`, `playbackId`, `playbackToken`, `slug`, `canonicalUrl` and
  `timestampUrl`; these fields may be absent or null, not guaranteed playback credentials.
  Check property presence
  (for example, `'text' in source`) and nullable fields before using them. Existing
  SSE/history consumers that assume every source is a `Segment` must add narrowing;
  the legacy source guarantee above applies only to non-opt-in JSON answers.
- Unknown event types still pass through at runtime. The parser stops at
  `message_complete` or `error`; ignore events your application does not recognize.

#### Migrating from 2.x

This is a **major TypeScript compatibility change**: existing SSE and conversation-history
sources are now `AISource[]`, even when you do not opt into focus/access. Replace
unconditional `Segment` field access with property-presence checks (such as
`'text' in source`) and null checks; render minimal focus citations from `videoId`
and `timestamp`. Before passing a source to a `Segment`-only component, validate all
its required fields rather than casting. Legacy non-opt-in JSON `AIResponse` still
has required `content`, `usage` and `sources: Segment[]`.

### Recommendations

Get AI-powered video recommendations based on topics — ideal for personalized learning paths, exam prep, and content discovery.

```typescript
// Streaming (default)
const stream = await bold.ai.recommendations({ 
  topics: ['contract law', 'ethics', 'client management'],
});

for await (const event of stream) {
  if (event.type === 'recommendations') {
    event.recommendations.forEach(rec => {
      console.log(`${rec.topic}:`);
      rec.videos.forEach(v => console.log(`  - ${v.title} (${v.relevance})`));
    });
  }
  if (event.type === 'text_delta') {
    process.stdout.write(event.delta); // AI guidance
  }
}

// Non-streaming
const response = await bold.ai.recommendations({ 
  topics: ['sales', 'marketing'],
  stream: false 
});
console.log(response.guidance);
console.log(response.recommendations);
```

**Options:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `topics` | `string[]` | Topics to find content for (required) |
| `stream` | `boolean` | `true` (default) for SSE, `false` for JSON |
| `limit` | `number` | Max videos per topic (default: 5, max: 20) |
| `collectionId` | `string` | Filter to a specific collection |
| `tags` | `string[]` | Filter by tags |
| `includeGuidance` | `boolean` | Include AI learning path narrative (default: true) |
| `context` | `AIContextMessage[]` | Previous conversation turns for follow-ups |

### Search

Fast semantic search with a brief AI-generated summary.

```typescript
const stream = await bold.ai.search({ 
  prompt: 'pricing strategies',
  limit: 10 
});

for await (const event of stream) {
  if (event.type === 'sources') {
    console.log(`Found ${event.sources.length} results`);
  }
}
```

### AI interaction tracking

`chat` (library-wide or video-scoped), `ask`, `coach`, and `search` accept an
optional `requestId` UUID, sent as `request_id`. Generate it once per intentional
user action and reuse it when retrying that action. A new question, follow-up, or
intentional repeated search gets a new UUID. The SDK does not generate IDs or retry
requests automatically.

`search` also accepts `searchMode: 'preview' | 'settled'`, sent as `search_mode`.
Omitting it preserves the server's `settled` default. Use `preview` for interim
searches and `settled` for the final submitted search; treat that final submission
as a new action with its own UUID.

```typescript
const action = {
  prompt: 'pricing strategies',
  requestId: crypto.randomUUID(),
  searchMode: 'settled' as const,
  stream: false as const,
};
const response = await bold.ai.search(action);
// If retrying this action, pass the same action.requestId.
console.log(response.interactionId);
```

JSON `AIResponse` and SSE `message_complete` events expose
`interactionId?: string | null` (camelized from `interaction_id`). Search previews
may return `null`; older servers may omit it. These IDs support **analytics
deduplication only**, not response replay or model-call deduplication. Persistence
is best-effort and asynchronous: receiving an ID is **not a durable acknowledgement**.

This does not change `videos.search()`, which calls `/videos?query=…`; the SDK does
not wrap the separate keyword `/search` endpoint.

Chat, video chat, `ask`/`coach`, and AI search also accept optional attribution:
`channel: 'portal' | 'embed' | 'api' | 'mcp' | 'unknown'`, `clientName: string`, and
`clientVersion: string`. These are sent as top-level `channel`, `client_name`, and
`client_version`. Omitted fields stay omitted; the backend normalizes missing or
malformed channel values to `unknown`. Attribution does not affect `requestId`
deduplication. Set `channel: 'portal'` explicitly in portal server proxies; these
labels are analytics metadata, not authorization signals.

### Video-Scoped Chat

Chat about a specific video by passing `videoId`. Uses only that video's transcript as context.

```typescript
const stream = await bold.ai.chat({ 
  videoId: 'video-id',
  prompt: 'What is discussed at the 5 minute mark?' 
});

for await (const event of stream) {
  if (event.type === 'text_delta') process.stdout.write(event.delta);
}

// With playback context (coming soon)
const stream = await bold.ai.chat({ 
  videoId: 'video-id',
  prompt: 'What does she mean by that?',
  currentTime: 847  // seconds
});
```

### Get Conversation History

In open mode, the existing one-argument call is unchanged:

```typescript
const conversation = await bold.ai.getConversation('550e8400-e29b-41d4-a716-446655440000');

console.log(`Created: ${conversation.createdAt}`);
for (const msg of conversation.messages) {
  console.log(`${msg.role}: ${msg.content}`);
}
```

For bound/gated history, use `getConversation(id, { viewer, access, focus })` with
the conversation's authorized scope and a server-only verified-access key, as in
the gated example above. The optional `GetConversationOptions` fields use the same
SDK shapes as chat. The SDK sends `viewer` as a query value and `access`/`focus` as
URL-encoded JSON in the GET query, preserving explicit `access: {}`; credentials
stay in the client's authentication headers, not the query.

### List a Viewer's Conversations

Call this on your server, keeping the API key out of browser code. Derive `viewer`
from your authenticated session, not an untrusted request parameter.

```typescript
// Server only. Derive viewer from your authenticated session.
const serverBold = createClient(process.env.BOLD_API_KEY!);
const page = await serverBold.ai.listConversations({ viewer, limit: 20, offset: 0 });
for (const conversation of page.conversations) {
  console.log(conversation.conversationId, conversation.title, conversation.preview);
}
const nextOffset = page.pagination.hasMore
  ? page.pagination.offset + page.pagination.limit
  : null;
```

Returns `ConversationList`: `{ conversations: ConversationSummary[], pagination: { limit, offset, hasMore } }`.
Items include library and video conversations visible to the credential, newest
first. Keys are camelized, including `messageCount` and nested `video.thumbnailUrl`;
nullable fields and the server's pagination values are preserved without reshaping.
`video` is only populated for video-scoped conversations. `viewer` accepts a UUID
or external ID. The server defaults `limit` to 20 (clamped to 1–100) and `offset`
to 0 (minimum 0).

HTTP failures throw `AIAPIError`, as with `getConversation`: missing viewer is
400 (`viewer_required`), unknown viewer is 404 (`viewer_not_found`), and disabled
AI is 403 (`feature_disabled`). When `createClient` is configured with
`getAccessToken`, `listConversations({ limit?, offset? })` omits `viewer` and
queries the token-scoped conversation list (`GET /api/v1/ai/chat`) automatically.
To delete a library conversation, call `bold.ai.deleteConversation(conversationId, options?)`.

### Find and reopen a conversation

Use the history methods on deployments that support viewer history. A signed
client gets its viewer and grants from the token. Use a fresh client or clear
its token when the signed-in viewer changes.

```typescript
const { ai } = createClient({ getAccessToken });
const recent = await ai.listHistory({ limit: 20 });
const { items } = await ai.searchHistory({ query: 'runway' });
const hit = items[0];
if (hit) {
  const thread = await ai.getHistory(hit.conversationId);
  const message = thread.messages.find(m => m.id === hit.messageId);
  // Show the whole thread for a title match. Render excerpts as plain text.
}
```

For another page, pass `recent.pagination.nextCursor` as `cursor` when present.
Use `videoId` to filter by a direct lesson or a library chat's first focus.
Check `thread.canContinue` before offering a reply. Reading an older thread
and continuing it have separate access checks.
Send `starter` on a new chat to record how it began, for example
`{ kind: 'learning_tool', tool: 'quiz' }`. Older chats may have no starter.

On a trusted server, pass a verified server credential to `createClient` and
include both `viewer` and `access` on each personal read. Resolve them from the
authenticated session and current permissions. Keep that key on the server.

```typescript
const history = await serverBold.ai.listHistory({ viewer, access, limit: 10 });
const results = await serverBold.ai.searchHistory({ viewer, access, query: 'runway' });
```

### Search conversations and the library together

`ai.searchUnified` returns separate keyword groups without generating an answer.
Omit `sources` to request all available groups. A public library request has no
personal results. Each group reports `available` and `hasMore`. To page a single
group, request just that source with `offset` and `limit` (up to 50).

```typescript
const { groups } = await ai.searchUnified({
  query: 'runway', sources: ['moments', 'conversations'], preview: true,
});
const time = groups.moments?.items[0]?.startSeconds;
```

For an intentional library submission, send `preview: false` and a UUID as
`requestId`. Reuse that ID on retries. The response includes an `interactionId`
for a recorded search. Previews and personal history searches return `null`.
All four methods accept an abort signal
in the options object. A denied read should stay denied when access changes.

### Rate an AI Answer

Use the optional `messageId` from a non-streaming `AIResponse` or a streaming
`message_complete` event to rate an assistant answer:

```typescript
const answer = await bold.ai.chat({ prompt: 'How do I get started?', stream: false });
if (answer.messageId) {
  const feedback = await bold.ai.rateMessage(answer.messageId, {
    rating: 'down',
    reasons: ['too_short'],
    note: 'Please include an example.',
  });
  await bold.ai.clearRating(feedback.messageId);
}
```

`rating` is `'up'` or `'down'`. Optional `reasons` accepts `'wrong'`,
`'not_in_video'`, `'too_short'`, `'off_topic'`, and `'other'`; `note` is optional.
`rateMessage` returns `MessageFeedback` with `messageId`, `rating`, `reasons`,
and a nullable `note`. `clearRating` resolves without a value. Both throw
`AIAPIError` with status 404 when the message is not on the caller's account.

### Multi-turn Conversations

Use the `context` parameter for follow-up questions:

```typescript
const first = await bold.ai.search({ 
  prompt: 'How do indie designers find clients?',
  stream: false 
});

const followUp = await bold.ai.search({
  prompt: 'What about cold outreach specifically?',
  context: first.context,
  stream: false
});
```

---

## Conversation Starters

Fetch conversation starter prompts, resolved per collection when available and
falling back to the account-level starters otherwise:

```typescript
import { isAnsweredStarter } from '@boldvideo/bold-js';

// Account-level starters (no collectionIds)
const { data: accountStarters } = await bold.conversationStarters.list();

// Resolve starters for one or more collections
const { data: starters } = await bold.conversationStarters.list({
  collectionIds: ['collection-uuid-1', 'collection-uuid-2']
});

starters.forEach((starter) => {
  if (!isAnsweredStarter(starter)) {
    console.log(starter.text, starter.source, starter.collectionId);
  }
});
```

Pass `viewer` (a Bold viewer UUID or your external ID, as on AI chat) to include
**Answered for you** items before the regular starters: up to three `unanswered`
items first, then at most one `revisited` item. Without
`viewer`, the request and response are unchanged; `collectionIds` still sends
the same comma-separated `collection_ids` query parameter.

`ConversationStarter` is now a union of the original `{ text, source, collectionId }`
shape and `AnsweredConversationStarter`. Use `isAnsweredStarter(item)` to narrow
before accessing variant-specific fields, including `source` and `collectionId`.
Answered items have `kind: 'answered'`, required `reason: 'unanswered' | 'revisited'`, `text`, nullable `chapter`,
`video: { id, title, thumbnail }` (nullable thumbnail), `at` (integer seconds ≥ 0),
and `conversation: { id, title }` (nullable title).

Render `reason: 'unanswered'` prominently: Pearl originally found nothing or only a weak answer, and this video is the first real answer.
Render `reason: 'revisited'` as a quiet starter: Pearl had answered, and this video covers the topic again.

**Always render `item.text` as card text. `conversation.title` is model-written
metadata and must never be shown as card text.** For example, render a button
that starts a focused chat when tapped:

```typescript
const viewer = 'your-external-member-id';
const { data: items } = await bold.conversationStarters.list({
  collectionIds: ['collection-uuid-1'],
  viewer
});

for (const item of items) {
  if (!isAnsweredStarter(item)) continue;
  const card = document.createElement('button');
  card.textContent = item.text;
  card.onclick = async () => {
    const stream = await bold.ai.chat({
      prompt: item.text,
      viewer,
      focus: { videoId: item.video.id, currentTime: item.at }
    });
    for await (const event of stream) {
      if (event.type === 'text_delta') console.log(event.delta);
    }
  };
  document.body.append(card);
}
```

---

## Analytics

### Explicit AI engagement (browser or server)

`bold.trackEngagement(options: TrackEngagementOptions): Promise<void>` sends
`POST /api/v1/event` independently of legacy `trackEvent` and its throttle.
Import `TrackEngagementOptions` from `@boldvideo/bold-js`.

| SDK field | Wire field | Meaning |
|---|---|---|
| `event` | `n` | `source_open` or `video_progress` |
| `interactionId` | `interaction_id` | Required interaction UUID from an AI response |
| `openId` | `playback_id` | Required new UUID per deliberate source open; **not a Mux playbackId** |
| `videoId` | `vid` | Required source video ID |
| `viewer?` | `viewer` | Existing viewer UUID or external ID |
| `watchedSeconds` | `watched_seconds` | Required for `video_progress`, absent for `source_open`; cumulative elapsed **playing wall-clock seconds for this open** |

```typescript
// On a deliberate source open, skip if the response has no interaction ID.
if (response.interactionId) {
  const open = {
    interactionId: response.interactionId,
    openId: crypto.randomUUID(),
    videoId: source.videoId,
  };
  void bold.trackEngagement({ ...open, event: 'source_open' });

  // Later, after the caller has measured 12.5 seconds spent playing:
  void bold.trackEngagement({ ...open, event: 'video_progress', watchedSeconds: 12.5 });
}
```

`source_open` only establishes the open; progress requires that open. Maintain the
counter in the caller, excluding paused/buffering time. Do not send absolute
playhead positions, seek deltas, or per-sample increments. Retries/reordered
progress use the same `openId`; the backend keeps the cumulative maximum. Generate
a fresh `openId` when the user deliberately opens a source again.

Calls are best-effort and safe to fire and forget: transport errors are caught,
and no automatic retry or shared throttle is applied. A resolved promise (including
HTTP 202) is **not a durable acknowledgement**. The backend validates tenant, viewer,
and source attribution; it retries capture/open races for at most 30 seconds and
does not create placeholder interactions. Server proxies must derive API keys and
viewer references from trusted tenant/session context, not browser claims.

### Legacy playback and page views

Track video events and page views for analytics.

```typescript
// Track video events (play, pause, complete, etc.)
bold.trackEvent({
  type: 'play',
  videoId: 'video-id',
  timestamp: 0
});

// Track page views
bold.trackPageView({
  path: '/videos/my-video',
  referrer: document.referrer
});
```

---

## TypeScript

All types are exported for full TypeScript support:

```typescript
import type { 
  Video, 
  Playlist, 
  Settings,
  Portal,
  PortalHero,
  MenuItem,
  AIEvent,
  AIResponse,
  AIChatResponse,
  AIChatUsage,
  AIRetrievalResponse,
  ChatOptions,
  SearchOptions,
  RecommendationsOptions,
  RecommendationsResponse,
  Recommendation,
  Conversation,
  GetConversationOptions,
  ListConversationsOptions,
  ConversationList,
  ConversationSummary,
  ConversationVideo,
  ConversationMessage,
  Source,
  Viewer,
  ViewerProgress,
  ViewerLookupParams,
  ListProgressOptions,
  ListVideosOptions,
  ListVideosLatestOptions,
  ListVideosIndexOptions,
  NotificationChannels,
  NotificationPreferencesResponse,
  NotificationChannelUpdate,
  UpdateNotificationPreferencesData,
  NotificationProvider,
  RegisterDeviceData,
  RegisterDeviceResponse,
  // Community API
  Post,
  PostAuthor,
  Comment,
  ReactionResponse,
  ReactionType,
  ReactionCounts,
  ReactOptions,
  Mention,
  MentionSkippedReport,
  CommunityPostCreateResponse,
  CommunityCommentCreateResponse,
  ListPostsOptions,
  ListMentionsOptions,
  MentionsUnreadCountResponse,
  MarkMentionsReadData,
  MarkMentionsReadResponse,
  CreatePostData,
  UpdatePostData,
  CreateCommentData,
  // Conversation Starters
  ConversationStarter,
  AnsweredConversationStarter,
  ConversationStarterSource,
  ListConversationStartersOptions
} from '@boldvideo/bold-js';
```

---

## Migration from v1.7.x

### Breaking: All response types now use camelCase

**All API responses** (videos, playlists, settings, AI) are now transformed to use idiomatic TypeScript/JavaScript naming:

```typescript
// Before (v1.7.x and earlier)
video.playback_id
video.published_at
video.stream_url
video.meta_data
settings.featured_playlists
settings.menu_items
settings.theme_config
playlist.is_private

// After (v1.8.0)
video.playbackId
video.publishedAt
video.streamUrl
video.metaData
settings.featuredPlaylists
settings.menuItems
settings.themeConfig
playlist.isPrivate
```

### Method Changes

| Old | New | Notes |
|-----|-----|-------|
| `bold.ai.ask(opts)` | `bold.ai.chat(opts)` | `ask()` still works but is deprecated |
| `bold.ai.coach(opts)` | `bold.ai.chat(opts)` | `coach()` still works but is deprecated |
| `bold.ai.chat(videoId, opts)` | `bold.ai.chat({ videoId, ...opts })` | Pass `videoId` in options |
| `bold.ai.recommend(opts)` | `bold.ai.recommendations(opts)` | `recommend()` still works but is deprecated |

### Type Renames

| Old Type | New Type |
|----------|----------|
| `AskOptions` | `ChatOptions` |
| `RecommendOptions` | `RecommendationsOptions` |
| `RecommendResponse` | `RecommendationsResponse` |

The old types are still exported as aliases for backward compatibility.

---

## Related Links

- **[Bold API Documentation](https://docs.boldvideo.com/docs/api)**
- **[GitHub Repository](https://github.com/boldvideo/bold-js)**
- **[npm Package](https://www.npmjs.com/package/@boldvideo/bold-js)**

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for details on how to contribute to this project.

## Security

See [SECURITY.md](SECURITY.md) for security policies and reporting vulnerabilities.

## License

MIT
