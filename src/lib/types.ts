/** Transport settings for video and viewer calls. Per-request values override client defaults. */
export type RequestOptions = {
  /** Request timeout in milliseconds. Zero disables the timeout. */
  timeout?: number;
  /** Node HTTP adapter only. Set to zero to reject redirects. */
  maxRedirects?: number;
  /** Cancels the request, including subsequent steps of viewer provisioning. */
  signal?: AbortSignal;
};

export type TranscriptVttResult =
  | { status: 'ready'; data: string }
  | { status: 'pending'; data: null };

export type VideoAttachment = {
  id: string;
  title: string;
  fileUrl: string;
  fileSize?: number;
  fileType?: string;
};

export type VideoDownloadUrls = {
  mp4?: string;
  audio?: string;
  legacyMp4?: string;
};

export type VideoSubtitles = {
  label: string;
  url: string;
  engine?: string;
  language: string;
};

export type VideoTranscript = {
  text: string;
  json: any;
};

export type VideoMetadata = {
  description: string;
  title: string;
  image: string | null;
};

export type Video = {
  captions: string;
  captionsLabel: string;
  captionsLang: string;
  description: string | null;
  duration: number;
  id: string;
  slug?: string;
  importedFrom: string | null;
  legacyVideoUrl: string | null;
  playbackId: string;
  playbackPolicy?: 'public' | 'signed' | null;
  /** Playback credential; do not log it or tokenized URLs. */
  playbackToken?: string | null;
  /** Storyboard credential; do not log it. */
  storyboardToken?: string | null;
  /** ISO8601 expiry; tokens last 12 hours. Re-fetch the video for fresh tokens. */
  playbackTokenExpiresAt?: string | null;
  publishedAt: string;
  streamUrl: string;
  teaser: string | null;
  thumbnail: string;
  title: string;
  type: string;

  metaData: VideoMetadata;

  chapters?: string;

  attachments?: VideoAttachment[];

  cta?: any | null;

  downloadUrls?: VideoDownloadUrls;

  internalId: string;

  playbackSpeed?: number;

  subtitles?: VideoSubtitles;

  tags?: string[];

  transcript?: VideoTranscript;
};

/**
 * Playback fields accepted by the pure helpers, including sparse AI sources.
 * @example
 * const source: PlaybackSource = { playbackId: 'playback-id', playbackToken: 'PLAYBACK_TOKEN' };
 */
export type PlaybackSource = {
  playbackId?: string | null;
  playbackPolicy?: 'public' | 'signed' | null;
  playbackToken?: string | null;
  storyboardToken?: string | null;
  streamUrl?: string | null;
  thumbnail?: string | null;
};

/**
 * Mux thumbnail options for public videos. Signed videos ignore these options.
 * @example
 * const options: ThumbnailOptions = { width: 640, time: 0, fitMode: 'crop' };
 */
export type ThumbnailOptions = {
  width?: number;
  height?: number;
  /** Thumbnail position in seconds. */
  time?: number;
  fitMode?: 'preserve' | 'stretch' | 'crop' | 'smartcrop' | 'pad';
};

export type Playlist = {
  description?: string;
  id: string;
  isPrivate: boolean;
  title: string;
  type: string;
  videos: Video[];
};

export type MenuItem = {
  icon: string | null;
  isExt: boolean;
  label: string;
  url: string;
  blank: boolean;
};

export type PortalDisplay = {
  showChapters: boolean;
  showTranscripts: boolean;
};

export type AssistantConfig = {
  headline: string;
  subheadline: string;
  suggestions: string[];
};

export type PortalLayout = {
  assistantConfig: AssistantConfig | null;
  showPlaylists: boolean;
  type: string;
  videosLimit: number;
};

export type PortalNavigation = {
  showAiSearch: boolean;
  showHeader: boolean;
  showSearch: boolean;
};

export type PortalTheme = {
  background: string;
  foreground: string;
  primary: string;
  fontBody: string;
  fontHeader: string;
  logoUrl: string;
  logoDarkUrl: string;
  logoWidth: number;
  logoHeight: number;
  headerSize: string;
  layout: string;
  radius: string;
  colorScheme: "toggle" | "light" | "dark";
  light: ThemeColors;
  dark: ThemeColors;
  cssOverrides: string | null;
};

export type PortalHero = {
  type: 'none' | 'custom';
};

export type CustomRedirect = {
  path: string;
  url: string;
  permanent: boolean;
};

export type AnalyticsProvider = 'plausible' | 'ga4' | 'fathom';

export type Portal = {
  colorScheme?: 'toggle' | 'light' | 'dark';
  display: PortalDisplay;
  hero: PortalHero;
  layout: PortalLayout;
  navigation: PortalNavigation;
  theme: PortalTheme;
  customRedirects?: CustomRedirect[];
  analyticsProvider?: AnalyticsProvider;
  analyticsId?: string;
};

export type ThemeColors = {
  accent: string;
  background: string;
  foreground: string;
  accentForeground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  ring: string;
  surface: string;
};

export type ThemeConfig = {
  radius: string;
  colorScheme: "toggle" | "light" | "dark";
  light: ThemeColors;
  dark: ThemeColors;
};

export type AccountAI = {
  avatarUrl: string;
  enabled: boolean;
  greeting: string;
  name: string;
};

export type AccountAISearch = {
  enabled: boolean;
};

/**
 * Multimodal (image upload) capability for the account. Server emits this on
 * `account.multimodal`. Older API instances may omit it entirely.
 */
export type MultimodalCapability = {
  enabled: boolean;
  maxImages?: number;
  acceptedMediaTypes?: string[];
};

export type PersonaEnabled = {
  enabled: true;
  name: string;
  greeting: string;
  conversationStarters: string[];
};

export type PersonaDisabled = {
  enabled: false;
};

export type Persona = PersonaEnabled | PersonaDisabled;

export type Account = {
  ai: AccountAI;
  aiSearch: AccountAISearch;
  multimodal?: MultimodalCapability;
  /** Voice availability from settings. Older API versions may omit this field. */
  voice?: { enabled: boolean };
  name: string;
  persona: Persona;
  slug: string;
};

// ============================================
// Conversation Starters API Types
// ============================================

export type ConversationStarterSource = "collection" | "account";

export type ConversationStarter = {
  text: string;
  source: ConversationStarterSource;
  collectionId: string | null;
} | AnsweredConversationStarter;

/** A newly published video answering a question the viewer asked. */
export type AnsweredConversationStarter = {
  kind: "answered";
  reason:
    /** Pearl found no or only a weak answer originally; this video is the first real answer. Show prominently. */
    | "unanswered"
    /** Pearl had answered; this video covers the topic again. Show as a quiet hint. */
    | "revisited";
  /** Card text and the prompt to use when starting a focused chat. */
  text: string;
  chapter: string | null;
  video: { id: string; title: string; thumbnail: string | null };
  /** Start of the answering moment in seconds (integer >= 0). */
  at: number;
  conversation: {
    id: string;
    /** Model-written metadata; never display as card text. Use `text` instead. */
    title: string | null;
  };
};

export type ListConversationStartersOptions = {
  collectionIds?: string[];
  /** Bold viewer UUID or your external ID, as on AI chat. */
  viewer?: string;
};

export type Settings = {
  featuredPlaylists: Playlist[];
  menuItems: MenuItem[];

  aiAvatar: string;
  aiName: string;
  aiGreeting?: string;
  chatDisclaimer?: string;
  hasAi: boolean;

  account: Account;

  faviconUrl?: string;
  logoDarkUrl?: string;
  logoUrl?: string;

  metaData: {
    channelName: string;
    description: string;
    image: string | null;
    noSeo: boolean;
    socialGraphImageUrl?: string;
    title: string;
    titleSuffix: string;
  };

  portal: Portal;

  themeConfig: ThemeConfig;

  version: string;
};

// AI Streaming Types (Unified API)

/**
 * Video segment from AI responses (used for both sources and citations)
 */
export interface Segment {
  id: string;              // Segment identifier
  videoId: string;         // Bold video ID
  title: string;           // Video title
  text: string;            // Transcript excerpt
  timestamp: number;       // Start time in seconds
  timestampEnd: number;    // End time in seconds
  playbackId: string;      // Mux playback ID for embedding
  playbackToken?: string | null;
  speaker?: string;        // Speaker name if detected
  cited?: boolean;         // Whether this segment is cited in the answer text
}

/**
 * @deprecated Use Segment instead
 */
export type Source = Segment;

/**
 * Alias for Segment - represents chunks the LLM actually cited
 */
export type Citation = Segment;

/**
 * Token usage statistics
 */
export interface AIUsage {
  inputTokens: number;
  outputTokens: number;
}

/** Actual token field names vary between focused and library answers; no totals are inferred. */
export type AIChatUsage = AIUsage | {
  promptTokens: number;
  completionTokens: number;
  totalCost?: number;
};

/** Library citation metadata; resources and attachments have no playback timestamps. */
export interface AICitationSource extends Omit<Segment, 'id' | 'videoId' | 'title' | 'timestamp' | 'timestampEnd' | 'playbackId' | 'speaker'> {
  id: string | null;
  videoId: string | null;
  title: string | null;
  timestamp: number | null;
  timestampEnd: number | null;
  playbackId: string | null;
  speaker?: string | null;
  sourceType?: 'transcript' | 'moment' | 'resource' | 'attachment' | null;
  documentType?: string | null;
  resourceId?: string | null;
  url?: string | null;
  thumbnailUrl?: string | null;
  collectionId?: string | null;
  attachmentId?: string | number | null;
  attachmentFilename?: string | null;
}

/** Focus citations can lack transcript details; playback and link metadata may be absent or null. */
export type AISource = (AICitationSource | Pick<Segment, 'videoId' | 'timestamp'>) & {
  title?: string | null;
  playbackId?: string | null;
  playbackToken?: string | null;
  slug?: string | null;
  canonicalUrl?: string | null;
  timestampUrl?: string | null;
};

export interface ChatFocus {
  videoId: string;
  currentTime?: number;
}

/** Caller-asserted collection permissions. Omitted lists mean none. */
export interface ChatAccess {
  answer?: string[];
  point?: string[];
  mention?: { collectionId: string; offer?: string }[];
}

/** MCP uses the same collection permissions as AI chat. An empty object grants nothing. */
export type McpAccess = ChatAccess;

export interface McpViewerContext {
  viewerId: string;
  externalId: string | null;
}

export interface McpConnectOptions {
  signingSecret: string;
  viewer: (req: Request) => string | null | undefined | Promise<string | null | undefined>;
  /** Context is supplied for signed POST checks, not browser GET requests. */
  access: (memberId: string, context?: McpViewerContext) => McpAccess | null | undefined | Promise<McpAccess | null | undefined>;
  signIn: string | ((req: Request) => Response | Promise<Response>);
  denied?: (req: Request) => Response | Promise<Response>;
  /** Receives sanitized errors. Return a custom GET response, or nothing for the fallback. */
  onError?: (error: import('./mcp').McpAPIError, req: Request) => Response | void | Promise<Response | void>;
  /** Trusted continuation host; defaults to https://mcp.boldvideo.io. */
  mcpUrl?: string;
}

export interface McpConnection {
  id: string;
  status: string;
  clientName: string | null;
  clientRedirectHost: string | null;
  connectedAt: string | null;
  lastUsedAt: string | null;
}

export interface AIScope {
  answeredFrom: 'focus' | 'library' | 'none';
  widenedFrom: 'focus' | null;
  reason: 'not_covered' | 'requested' | null;
  focus: { videoId: string; title: string } | null;
}

export interface AIPointer {
  videoId: string;
  title: string;
  collectionId: string;
  canonicalUrl: string | null;
  moments: { timestamp: number; timestampEnd: number; timestampUrl: string | null }[];
}

export interface AILockedMatch {
  offer: string;
  collectionIds: string[];
  videoCount: number;
  titles: string[];
}

/**
 * SSE event types for AI streaming responses
 */
export type AIEvent =
  | { type: "message_start"; conversationId?: string; videoId?: string }
  | { type: "conversation_created"; conversationId: string }
  | { type: "progress"; stage: string; message: string; scope?: 'focus' | 'library' }
  | ({ type: "scope" } & AIScope)
  | { type: "pointers"; pointers: AIPointer[] }
  | { type: "locked_matches"; lockedMatches: AILockedMatch[] }
  | { type: "sources"; sources: AISource[] }
  | { type: "citation_map"; citationMap: Record<string, AICitationSource> }
  | { type: "answer"; content: string; sources?: AISource[]; citationMap?: Record<string, number>; usage?: AIChatUsage | null }
  | { type: "text_delta"; delta: string }
  | { type: "recommendations"; recommendations: Recommendation[] }
  | ({ type: "message_complete"; messageId?: string; interactionId?: string | null; conversationId?: string; citations?: AISource[]; scope?: AIScope; pointers?: AIPointer[]; lockedMatches?: AILockedMatch[]; context?: AIContextMessage[]; recommendations?: Recommendation[]; guidance?: string } & (
    | { responseType?: "answer" | "clarification"; content: string; sources?: AISource[]; usage?: AIChatUsage | null }
    | { responseType: "retrieval"; content?: never; sources: AICitationSource[]; usage?: never; confidence: string; metadata: Record<string, unknown> }
  ))
  | { type: "error"; code: string; message: string; retryable: boolean }
  | { type: "image_analysis"; status: "analyzing" }
  | { type: "image_analysis"; status: "complete"; description: string };

/**
 * Image attachment payload accepted by bold.ai.chat / ask / coach / search.
 *
 * - `File` and `Blob` are auto-encoded to base64 by the SDK.
 * - The pre-encoded form lets callers cache encoded payloads or build them
 *   from non-DOM sources.
 */
export type ImageInput =
  | File
  | Blob
  | { type: 'base64'; mediaType: string; data: string };

/**
 * Non-streaming answer response for /ai/chat, /ai/videos/:id/chat, and /ai/search.
 * Chat requests with synthesize: false return AIRetrievalResponse instead.
 */
export interface AIResponse {
  /** Assistant message ID for rating feedback, when supplied by the server. */
  messageId?: string;
  /** Analytics correlation ID, not a durable persistence acknowledgement. May be null for search previews. */
  interactionId?: string | null;
  conversationId?: string;       // Present for /chat endpoints (primary identifier)
  videoId?: string;              // Present for /videos/:id/chat
  /** @deprecated Use conversationId instead. Will be removed in v2. */
  id?: string;                   // Deprecated alias for conversationId
  responseType?: "answer" | "clarification";
  content: string;
  usage: AIUsage;
  sources: Segment[];
  scope?: AIScope;
  pointers?: AIPointer[];
  lockedMatches?: AILockedMatch[];
  model?: string;
  context?: AIContextMessage[];  // Present for /search, absent for /chat
}

/** Opt-in focus/access answer; routing-only responses have null usage. */
export interface AIChatResponse extends Omit<AIResponse, 'usage' | 'sources'> {
  usage: AIChatUsage | null;
  sources: AISource[];
  citations?: AISource[];
  metadata?: Record<string, unknown>;
}

/** Non-streaming chat response when synthesize: false; no answer content or synthesis usage. */
export interface AIRetrievalResponse {
  conversationId?: string;
  id?: string;
  interactionId?: string | null;
  responseType: "retrieval";
  sources: AICitationSource[];
  scope?: AIScope;
  confidence: string;
  metadata: Record<string, unknown>;
}

/**
 * Options for bold.ai.chat()
 * 
 * `focus` uses /ai/chat, even when videoId is also provided.
 * Without focus, videoId keeps using /ai/videos/:id/chat.
 */
export interface ChatOptions {
  prompt: string;
  /** The action that started a new conversation. Ignored for follow-ups. */
  starter?: ChatStarter;
  /** Cancels the HTTP request and response body when aborted. */
  signal?: AbortSignal;
  /** UUID for analytics deduplication. Reuse on retries; generate a new UUID for each intentional action. */
  requestId?: string;
  /** Analytics attribution only; does not affect requestId deduplication. Missing/malformed values become unknown on the server. */
  channel?: 'portal' | 'embed' | 'api' | 'mcp' | 'unknown';
  clientName?: string;
  clientVersion?: string;
  stream?: boolean;          // Default: true
  conversationId?: string;   // Pass to continue existing conversation
  collectionId?: string;
  collectionIds?: string[];
  viewer?: string;
  viewerProfile?: string | Record<string, string | number | boolean>;
  synthesize?: boolean;
  /** Per-turn video focus on the library chat route. */
  focus?: ChatFocus;
  /** Resend on every turn. When present, overrides collectionIds; empty means none. */
  access?: ChatAccess;
  tags?: string[];           // Filter by tags
  
  /**
   * @deprecated Use focus for video-first answers with library fallback.
   * Without focus, keeps the legacy video-only route.
   */
  videoId?: string;
  
  /**
   * Current playback position in seconds. Only used when videoId is set.
   * Helps AI understand what the viewer just watched.
   */
  currentTime?: number;

  /**
   * Optional image attachments. File/Blob items are auto-encoded to base64.
   * Pre-encoded `{ type: 'base64', mediaType, data }` items are passed through.
   * Server-side limits (count, media types) are exposed on
   * `settings.account.multimodal`.
   */
  images?: ImageInput[];
}

/**
 * @deprecated Use ChatOptions instead
 */
export type AskOptions = ChatOptions;

/**
 * Conversation message for AI context
 */
export interface AIContextMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Options for bold.ai.search()
 */
export interface SearchOptions {
  prompt: string;
  /** Cancels the HTTP request and response body when aborted. */
  signal?: AbortSignal;
  /** UUID for analytics deduplication. Reuse on retries; generate a new UUID for each intentional action. */
  requestId?: string;
  /** Analytics attribution only; does not affect requestId deduplication. Missing/malformed values become unknown on the server. */
  channel?: 'portal' | 'embed' | 'api' | 'mcp' | 'unknown';
  clientName?: string;
  clientVersion?: string;
  /** Omitted means settled. Preview searches may return a null interactionId. */
  searchMode?: 'preview' | 'settled';
  stream?: boolean;          // Default: true
  limit?: number;
  collectionId?: string;
  videoId?: string;
  tags?: string[];           // Filter by tags
  context?: AIContextMessage[];

  /** Optional image attachments. See ChatOptions.images. */
  images?: ImageInput[];
}

/**
 * ChatOptions with videoId required - for video-scoped chat.
 * @deprecated Use ChatOptions with videoId instead
 */
export type VideoChatOptions = Omit<ChatOptions, 'videoId' | 'collectionId' | 'tags'> & { videoId?: never };

/**
 * A recommended video with relevance score
 */
export interface RecommendationVideo {
  videoId: string;
  title: string;
  playbackId: string;
  playbackToken?: string | null;
  relevance: number;
  reason: string;
}

/**
 * A topic recommendation with its videos
 */
export interface Recommendation {
  topic: string;
  videos: RecommendationVideo[];
}

/**
 * Options for bold.ai.recommendations()
 */
export interface RecommendationsOptions {
  topics: string[];               // Topics to find content for (required, max: 10)
  stream?: boolean;               // Default: true
  limit?: number;                 // Max videos per topic (default: 5, max: 20)
  collectionId?: string;
  tags?: string[];
  includeGuidance?: boolean;      // Default: true (include AI learning path narrative)
  context?: AIContextMessage[];   // Previous conversation turns for follow-ups
}

/**
 * @deprecated Use RecommendationsOptions instead
 */
export type RecommendOptions = RecommendationsOptions;

/**
 * Non-streaming response for recommendations endpoint
 */
export interface RecommendationsResponse {
  recommendations: Recommendation[];
  guidance: string;
  sources: Source[];
  context?: AIContextMessage[];
  usage?: AIUsage;
}

/**
 * @deprecated Use RecommendationsResponse instead
 */
export type RecommendResponse = RecommendationsResponse;

export type FeedbackReason = 'wrong' | 'not_in_video' | 'too_short' | 'off_topic' | 'other';

export interface MessageFeedback {
  messageId: string;
  rating: 'up' | 'down';
  reasons: FeedbackReason[];
  note: string | null;
}

/**
 * A message in a conversation
 */
export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  sources: AISource[];
  insertedAt: string;
  interactionId?: string | null;
  focus?: ChatFocus;
  scope?: AIScope;
  pointers?: AIPointer[];
  lockedMatches?: AILockedMatch[];
}

/**
 * Conversation metadata
 */
export interface ConversationMetadata {
  originalQuery: string;
  status: string;
  confidence: string;
  chunksFound: number;
}

/**
 * Full conversation with message history
 */
export interface Conversation {
  conversationId: string;
  messages: ConversationMessage[];
  metadata: ConversationMetadata;
  createdAt: string;
  updatedAt: string;
}

/** Options for listing a viewer's conversations. Pagination defaults and limits are applied by the server. */
export interface ListConversationsOptions {
  /** Viewer UUID or external ID. */
  viewer: string;
  /** Defaults to 20; the server clamps to 1..100. */
  limit?: number;
  /** Defaults to 0; the server enforces a minimum of 0. */
  offset?: number;
}

/** Video attached to a video-scoped conversation summary. */
export interface ConversationVideo {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  url: string | null;
}

/** A viewer's conversation without its message history. */
export interface ConversationSummary {
  conversationId: string;
  scope: 'library' | 'video' | null;
  title: string | null;
  preview: string | null;
  status: string;
  messageCount: number;
  video: ConversationVideo | null;
  focusVideo?: ConversationVideo | null;
  /** Initial playhead in seconds, when the first focused video is available. */
  currentTime?: number | null;
  starter?: ChatStarter | { kind: 'unknown'; tool?: null };
  createdAt: string;
  updatedAt: string;
  channel: NonNullable<ChatOptions['channel']>;
  client: string | null;
}

/** Conversation page with the server's pagination values, unchanged. */
export interface ConversationList {
  conversations: ConversationSummary[];
  pagination: { limit: number; offset: number; hasMore: boolean };
}

/** Per-request identity and grants for history. Gated conversations require their bound viewer/access/focus. */
export interface GetConversationOptions {
  viewer?: string;
  access?: ChatAccess;
  focus?: ChatFocus;
}

/** Per-request identity and grants when deleting a gated conversation with a server API key. */
export type DeleteConversationOptions = GetConversationOptions;

/** Pagination options for listing conversations with a short-lived AI access token (`bat_...`). */
export interface TokenListConversationsOptions {
  /** Defaults to 20; the server clamps to 1..100. */
  limit?: number;
  /** Defaults to 0; the server enforces a minimum of 0. */
  offset?: number;
}

export type ChatStarter =
  | { kind: 'question' | 'suggested_question'; tool?: null }
  | { kind: 'learning_tool'; tool: 'summary' | 'key_points' | 'quiz' | 'explain' };

/** Pass both fields on the server. Signed clients derive both from the token. */
export interface HistoryScope {
  viewer: string;
  access: ChatAccess;
}

export interface HistoryOptions {
  limit?: number;
  /** Pass pagination.nextCursor from the preceding page with the same filters. */
  cursor?: string;
  videoId?: string;
  signal?: AbortSignal;
}

export interface HistoryPage {
  conversations: ConversationSummary[];
  pagination: { limit: number; hasMore: boolean; nextCursor: string | null };
}

export interface HistoryDetail extends Omit<ConversationSummary, 'preview'> {
  canContinue: boolean;
  messages: ConversationMessage[];
}

export interface HistorySearchOptions extends TokenListConversationsOptions {
  query: string;
  videoId?: string;
  signal?: AbortSignal;
}

interface KeywordHit {
  id: string;
  title: string | null;
  excerpt: string | null;
}

export interface ConversationHit extends KeywordHit {
  type: 'conversation';
  conversationId: string;
  /** A title match opens the whole conversation. */
  messageId: string | null;
  role: 'user' | 'assistant' | null;
}

export interface HistorySearchResult {
  items: ConversationHit[];
  hasMore: boolean;
}

export interface VideoHit extends KeywordHit {
  type: 'video';
  videoId: string;
  startSeconds: number | null;
}

export interface MomentHit extends KeywordHit {
  type: 'moment';
  videoId: string;
  startSeconds: number;
}

export interface AttachmentHit extends KeywordHit {
  type: 'attachment';
  videoId: string;
  attachmentId: string;
}

export interface SearchGroup<T> {
  available: boolean;
  items: T[];
  hasMore: boolean;
}

export interface UnifiedSearchResult {
  /** Null for previews, conversation-only searches and searches within a video. */
  interactionId: string | null;
  groups: {
    videos?: SearchGroup<VideoHit>;
    moments?: SearchGroup<MomentHit>;
    attachments?: SearchGroup<AttachmentHit>;
    conversations?: SearchGroup<ConversationHit>;
  };
}

export interface UnifiedSearchOptions extends HistorySearchOptions {
  sources?: (keyof UnifiedSearchResult['groups'])[];
  /** Defaults to true. Set to false when the viewer submits a library search. */
  preview?: boolean;
  /** Generate one UUID per submission and reuse it on retries. */
  requestId?: string;
}

/** Short-lived signed AI access token returned by POST /api/v1/ai/tokens. */
export interface AIAccessToken {
  /** Signed bearer token (`bat_...`) safe to pass to a browser for the authenticated viewer. */
  token: string;
  /** ISO-8601 UTC timestamp when the token expires. */
  expiresAt: string;
  /** Token lifetime in seconds. */
  expiresIn: number;
}

/** Options for minting a short-lived signed AI access token on your server. */
export interface CreateAIAccessTokenOptions {
  /** Existing viewer UUID or external ID resolved from your authenticated session. */
  viewer: string;
  /** Explicit collection entitlements for this viewer (`answer`, `point`, `mention`). */
  access: ChatAccess;
  /** Optional lifetime in seconds (60 to 3600; defaults to 1800). */
  ttlSeconds?: number;
  /** Cancels the HTTP request when aborted. */
  signal?: AbortSignal;
}

/**
 * Value returned by a `getAccessToken` callback.
 * Accepts a raw token string, the camelCase object returned by `bold.ai.createAccessToken()`,
 * or the raw JSON object from `POST /api/v1/ai/tokens` (`expires_at` / `expires_in`).
 */
export type AIAccessTokenResult =
  | string
  | {
      token: string;
      expiresAt?: string | number | Date;
      expires_at?: string | number | Date;
      expiresIn?: number;
      expires_in?: number;
    };

/** Async or sync callback returning a short-lived signed AI access token (`bat_...`). */
export type GetAIAccessToken = () =>
  | AIAccessTokenResult
  | Promise<AIAccessTokenResult>;

/** Explicit engagement attributed to an AI interaction. Independent of legacy trackEvent. */
export type TrackEngagementOptions = {
  /** Interaction UUID returned by AI. Skip tracking when it is missing or null. */
  interactionId: string;
  /** UUID per deliberate source open; serialized as playback_id. Not a Mux playbackId. */
  openId: string;
  videoId: string;
  /** Existing viewer UUID or external ID. */
  viewer?: string;
} & (
  | { event: 'source_open'; watchedSeconds?: never }
  | {
      event: 'video_progress';
      /** Cumulative elapsed playing wall-clock seconds for this open, never playhead/seek deltas. */
      watchedSeconds: number;
    }
);

// ============================================
// Viewers API Types
// ============================================

/**
 * Viewer represents an external user from a course platform
 */
export type Viewer = {
  id: string;
  name: string;
  email?: string;
  externalId?: string;
  displayName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  avatarUrl?: string | null;
  computedDisplayName?: string;
  isAdmin?: boolean;
  createdAt?: string;
  /** Key-value metadata. Keys must start with letter/underscore, contain only alphanumeric/underscore */
  traits?: Record<string, unknown>;
  insertedAt: string;
  updatedAt: string;
};

/**
 * Progress record for a viewer-video pair
 */
export type ViewerProgress = {
  id: string;
  createdAt?: string;
  viewerId: string;
  videoId: string;
  /** Current playback position in seconds */
  currentTime: number;
  /** Total video duration in seconds */
  duration: number;
  /** Calculated: (currentTime / duration) * 100 */
  percentage: number;
  completed: boolean;
  completedAt?: string;
  insertedAt: string;
  updatedAt: string;
};

/**
 * Options for listing viewer progress
 */
export type ListProgressOptions = {
  /** Filter by completion status */
  completed?: boolean;
  /** Filter to videos in a specific collection */
  collectionId?: string;
};

/**
 * Data for creating a new viewer
 */
export type CreateViewerData = {
  /** Display name (required) */
  name: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
  notifyEmail?: boolean;
  notifyPush?: boolean;
  /** Email address for lookup */
  email?: string;
  /** Your platform's user ID for lookup */
  externalId?: string;
  /** Key-value metadata. Keys must start with letter/underscore, contain only alphanumeric/underscore */
  traits?: Record<string, unknown>;
};

/** Only the external ID identifies a viewer. Other values are used on creation only. */
export type FindOrCreateViewerData = CreateViewerData & { externalId: string };

export type ListViewersOptions = { page?: number; pageSize?: number };

export type ViewerListMeta = {
  page: number;
  pageSize: number;
  totalEntries: number;
  totalPages: number;
};

/** Data for updating an existing viewer */
export type UpdateViewerData = {
  name?: string;
  email?: string;
  externalId?: string;
  /** Note: traits are replaced entirely, not merged */
  traits?: Record<string, unknown>;
};

/**
 * Data for saving video progress
 */
export type SaveProgressData = {
  /** Current playback position in seconds (must be non-negative) */
  currentTime: number;
  /** Total video duration in seconds (must be positive) */
  duration: number;
};

export type SaveProgressResult = {
  /** The stored position, which may be older than the requested one. */
  data: ViewerProgress;
  /** True when the server returned X-Rate-Limited: true and skipped the write. */
  rateLimited: boolean;
};

/**
 * Metadata returned with progress list
 */
export type ProgressListMeta = {
  /** Total number of progress records */
  total: number;
  /** Number of completed videos */
  completed: number;
  /** Number of in-progress videos */
  inProgress: number;
};

// ============================================
// Session Management API Types
// ============================================

export type AuthSessionPlatform = "web" | "ios" | "android";

export type AuthSessionCreateData = {
  /** Stable browser/native device identifier from your app */
  deviceId: string;
  platform: AuthSessionPlatform;
  userAgent?: string;
  /**
   * End-user IP address to attribute the session to, for coarse geo
   * resolution (`location`/region on session objects). Same trust model as
   * `userAgent`: caller-supplied. Server-authoritative integrators should set
   * this to the viewer's IP (e.g. the leftmost `x-forwarded-for` entry), since
   * the transport IP Bold sees is the datacenter egress. When omitted, the
   * backend falls back to the proxy-aware transport IP.
   */
  clientIp?: string;
};

export type AuthActiveSession = {
  id: string;
  deviceId: string;
  deviceLabel?: string | null;
  platform: AuthSessionPlatform | string;
  lastSeenAt: string;
  insertedAt: string;
};

export type AuthSessionCreatedResponse = {
  sessionId: string;
  expiresAt: string;
  bypassed?: never;
  challengeRequired?: never;
};

export type AuthSessionBypassedResponse = {
  sessionId: null;
  bypassed: true;
  expiresAt?: never;
  challengeRequired?: never;
};

export type AuthSessionChallengeResponse = {
  challengeRequired: true;
  challengeId: string;
  emailHint: string | null;
  sessionId?: never;
};

export type AuthSessionCreateResponse =
  | AuthSessionCreatedResponse
  | AuthSessionBypassedResponse
  | AuthSessionChallengeResponse;

export type AuthSessionListResponse = {
  data: AuthActiveSession[];
};

export type AuthSessionVerifyResponse =
  | { valid: true; reason?: never }
  | {
      valid: false;
      reason: "session_not_found" | "session_revoked" | "session_expired" | string;
    };

export type AuthSessionRevokeResponse = {
  ok: boolean;
  sessionId: string;
};

export type AuthSessionRevokeOthersResponse = {
  ok: boolean;
  revokedCount: number;
};

export type AuthChallengeResendResponse = {
  ok: boolean;
  challengeId: string;
  emailHint: string | null;
  resendCount: number;
  expiresAt: string;
};

export type NotificationProvider = "expo" | "fcm" | "apns";

export type RegisterDeviceData = {
  provider: NotificationProvider;
  token: string;
};

export type RegisterDeviceResponse = {
  ok: boolean;
  sessionId: string;
  provider: NotificationProvider;
};

export type SessionManagementViewerState = {
  viewerId: string;
  externalId: string;
  activeSessionCount: number;
  policyDefaultDeviceLimit: number;
  effectiveDeviceLimit: number | null;
  effectiveDeviceLimitSource: "policy" | "override" | "exempt";
  deviceLimitOverride: number | null;
  sessionManagementExempt: boolean;
  adminOverridesAllowed: boolean;
  canUpdateDeviceLimitOverride: boolean;
  canUpdateSessionManagementExemption: boolean;
};

export type SessionManagementViewerStateResponse = {
  data: SessionManagementViewerState;
};

export type SessionManagementViewerResolveResponse = SessionManagementViewerStateResponse;

export type SessionManagementViewerSessionsResponse = {
  viewer: SessionManagementViewerState;
  data: SessionManagementSession[];
};

/**
 * Bold's impossible-travel verdict for a session, exposed as a label only.
 *
 * `"impossible_travel"` means Bold flagged the sign-in as physically
 * implausible (two sessions too far apart to travel between in the elapsed
 * time). Label only — the SDK never exposes coordinates, the raw IP, or
 * derived distance/speed metrics.
 */
export type TravelVerdict = "impossible_travel";

export type SessionManagementSession = {
  id: string;
  deviceId: string;
  deviceLabel?: string | null;
  platform: AuthSessionPlatform | string;
  lastSeenAt: string;
  insertedAt: string;
  revokedAt?: string | null;
  revokedBy?: string | null;
  revokedReason?: string | null;
  /**
   * Impossible-travel verdict label: `"impossible_travel"` when the sign-in
   * was flagged, otherwise `null`. Surfaced by the admin-scoped
   * session-management viewer-sessions API.
   *
   * Optional on the type (consistent with the other nullable fields here, so
   * the field stays additive), but SDK responses always populate it:
   * `listViewerSessionsByExternalId` normalizes a missing value to `null`,
   * whether the session is unflagged or the backend predates the field.
   */
  travelVerdict?: TravelVerdict | null;
};

export type SessionManagementRevokeSessionResponse = {
  ok: boolean;
  sessionId: string;
};

export type SessionManagementRevokeAllResponse = {
  ok: boolean;
  revokedCount: number;
};

// ============================================
// Video List Options
// ============================================

/**
 * Options for listing videos from /videos/latest endpoint
 */
export type ListVideosLatestOptions = {
  /** Max videos to return (default: 12) */
  limit?: number;
  /** Filter by tag */
  tag?: string;
  /** Filter to videos in a specific collection */
  collectionId?: string;
  /** Viewer UUID for watch progress */
  viewerId?: string;
};

/**
 * Options for listing videos from /videos (index) endpoint with pagination
 */
export type ListVideosIndexOptions = {
  /** Page number for pagination */
  page?: number;
  /** Filter by tag */
  tag?: string;
  /** Filter to videos in a specific collection */
  collectionId?: string;
};

/**
 * Combined options for bold.videos.list()
 * 
 * If `page` is provided, uses /videos (index) endpoint.
 * Otherwise, uses /videos/latest endpoint.
 * 
 * Note: `page` and `limit`/`viewerId` are mutually exclusive.
 */
export type ListVideosOptions =
  | (ListVideosLatestOptions & { page?: never })
  | (ListVideosIndexOptions & { limit?: never; viewerId?: never });

// ============================================
// Notification API Types
// ============================================

export type NotificationChannels = {
  email: boolean;
  push: boolean;
};

export type NotificationPreferencesResponse = {
  channels: NotificationChannels;
};

export type NotificationChannelUpdate =
  | { email: boolean; push?: boolean }
  | { email?: boolean; push: boolean };

export type UpdateNotificationPreferencesData = {
  channels: NotificationChannelUpdate;
};

// ============================================
// Community API Types
// ============================================

/**
 * Minimal profile object for list contexts
 */
export type UserSummary = {
  id: string;
  name: string;
  avatarUrl: string | null;
};

/**
 * Author information for posts and comments (extended for admin context)
 */
export type PostAuthor = UserSummary & {
  email?: string;
  isAdmin?: boolean;
};

/**
 * The name of a reaction, such as `like`, `love` or `thanks`. Bold keeps no
 * list of them: your app chooses the names it offers and how to draw each one.
 * A name is a lowercase letter followed by up to 31 lowercase letters, digits
 * or underscores. `like` is what a reaction without a type is.
 */
export type ReactionType = string;

/**
 * Reactions per type. Types with none are omitted; the values sum to `count`.
 */
export type ReactionCounts = Record<ReactionType, number>;

/**
 * Reaction summary with users who reacted
 */
export type ReactionSummary = {
  count: number;
  counts: ReactionCounts;
  /** Users who reacted (capped to 10 from API), each with the reaction they left */
  reactedBy: (UserSummary & { reaction: ReactionType })[];
  /** Present when viewer context exists */
  viewerHasReacted?: boolean;
  /** The viewer's reaction, null if none. Present when viewer context exists */
  viewerReaction?: ReactionType | null;
};

/**
 * Per-comment reaction state.
 * Comments do not return a `reactedBy` list (unlike post reactions).
 */
export type CommentReactionSummary = {
  count: number;
  counts: ReactionCounts;
  /** Present when viewer context (X-Viewer-ID) exists */
  viewerHasReacted?: boolean;
  /** The viewer's reaction, null if none. Present when viewer context exists */
  viewerReaction?: ReactionType | null;
};

/**
 * Comment summary with users who commented
 */
export type CommentSummary = {
  count: number;
  /** Users who commented (capped to 10 from API) */
  commentedBy: UserSummary[];
  /** Full comment threads (present in detail only) */
  items?: CommentThread[];
};

/**
 * A reply to a comment
 */
export type Reply = {
  id: string;
  content: string;
  depth: number;
  createdAt: string;
  updatedAt: string;
  replies: Reply[];
  editedAt?: string | null;
  /** Deleted parents have empty content and keep their replies. */
  deletedAt?: string | null;
  /** Null for deleted placeholders. */
  author: UserSummary | null;
  /** May be omitted when the API embeds this reply beneath its parent. */
  parentCommentId?: string;
  reactions: CommentReactionSummary;
};

/**
 * A top-level comment with replies
 */
export type CommentThread = {
  id: string;
  content: string;
  depth: number;
  createdAt: string;
  updatedAt: string;
  editedAt?: string | null;
  /** Render a placeholder when set; hide edit, react and reply actions. */
  deletedAt?: string | null;
  /** Null for deleted placeholders. */
  author: UserSummary | null;
  replies: Reply[];
  reactions: CommentReactionSummary;
};

/**
 * @deprecated Use CommentThread instead
 * A comment on a community post (legacy format)
 */
export type Comment = {
  id: string;
  content: string;
  /** Nesting depth (0 = top-level) */
  depth: number;
  reactionsCount: number;
  /** Whether current viewer has reacted (only present when X-Viewer-ID header sent) */
  viewerReacted?: boolean;
  /** @deprecated Use author instead */
  viewer: PostAuthor;
  /** Null for deleted placeholders. */
  author: PostAuthor | null;
  /** Nested replies */
  replies: Comment[];
  createdAt: string;
  updatedAt: string;
  editedAt?: string | null;
  deletedAt?: string | null;
};

/**
 * A community post (list view)
 */
export type Post = {
  id: string;
  content: string;
  category?: string;
  pinned?: boolean;
  pinnedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  /** Last actual content edit; pin changes and import repairs do not set this. */
  editedAt?: string | null;
  author: PostAuthor;
  reactions: ReactionSummary;
  comments: CommentSummary;
  /** @deprecated Use reactions.count */
  reactionsCount?: number;
  /** @deprecated Use comments.count */
  commentsCount?: number;
  /** @deprecated Use reactions.viewerHasReacted */
  viewerReacted?: boolean;
  /** @deprecated Use author */
  viewer?: PostAuthor;
};

/**
 * Response from react endpoints (toggle)
 */
export type ReactionResponse = {
  reacted: boolean;
  /** The viewer's reaction after the call, null once removed */
  reaction: ReactionType | null;
  reactionsCount: number;
  counts: ReactionCounts;
};

/**
 * Options for react calls
 */
export type ReactOptions = {
  /**
   * The reaction to leave. Omit it to toggle a like. Sending the type the
   * viewer already holds removes it; sending a different one changes it.
   */
  type?: ReactionType;
};

export type MentionSkippedReport = {
  skipped: string[];
};

export type CommunityPostCreateResponse = {
  data: Post;
  mentions?: MentionSkippedReport;
};

export type CommunityCommentCreateResponse = {
  data: CommentThread;
  mentions?: MentionSkippedReport;
};

export type CommunityCommentUpdateResponse = {
  data: CommentThread;
  mentions?: MentionSkippedReport;
};

export type Mention = {
  id: string;
  postId: string;
  commentId: string | null;
  author: UserSummary;
  excerpt: string | null;
  createdAt: string;
  readAt: string | null;
};

/**
 * Pagination metadata from API
 */
export type PaginationMeta = {
  /** Current page (1-indexed) */
  page: number;
  /** Items per page */
  pageSize: number;
  /** Total items across all pages */
  totalEntries: number;
  /** Total number of pages */
  totalPages: number;
};

/**
 * Paginated response wrapper
 */
export type PaginatedResponse<T> = {
  data: T[];
  meta: PaginationMeta;
};

/**
 * Options for searching community posts and comments
 */
export type CommunitySearchOptions = {
  /** Search query: at most 200 characters and 12 words. Validated by the API. */
  query: string;
  /** Integer from 1 to 10000. Omit to use the API default. */
  page?: number;
  /** Integer from 1 to 100. Omit to use the API default. */
  pageSize?: number;
  sort?: 'relevance' | 'newest';
  /** Opaque public author identity: native viewer UUID or kajabi-archive:<profile-id-or-name>. */
  authorId?: string;
  /** Inclusive UTC start date, YYYY-MM-DD. */
  from?: string;
  /** Inclusive UTC end date, YYYY-MM-DD. */
  to?: string;
  /** Optional viewer context, sent as X-Viewer-ID rather than a query parameter. */
  viewerId?: string;
};

export type CommunitySearchResult = {
  postId: string;
  /** Parent thread's public author identity, for blocking even on comment hits. */
  postAuthorId: string;
  /** Live parent/grandparent comment identities, nearest first; empty for post/top-level hits. */
  ancestorAuthorIds: string[];
  commentId: string | null;
  contentPreview: string;
  snippet: string;
  /** Half-open Unicode codepoint ranges. Slice Array.from(snippet), not UTF-16 strings. */
  highlights: { start: number; end: number }[];
  author: {
    /** Opaque public identity: native viewer UUID or kajabi-archive:<profile-id-or-name>. */
    id: string;
    name: string;
    avatarUrl: string | null;
    /** True when the displayed author comes from imported archive attribution. */
    archived: boolean;
  };
  createdAt: string;
};

/** Options for listing community posts. */
export type ListPostsOptions = {
  /** Filter by category (e.g., "announcements", "general") */
  category?: string;
  /** Page number (1-indexed, default: 1) */
  page?: number;
  /** Items per page (default: 20, max: 100) */
  pageSize?: number;
  /** Viewer ID to include viewerHasReacted in response */
  viewerId?: string;
};

export type ListMentionsOptions = {
  /** Page number (1-indexed, default: 1) */
  page?: number;
  /** Items per page (default: 20, max: 100) */
  pageSize?: number;
};

export type MentionsUnreadCountResponse = {
  data: {
    count: number;
  };
};

export type MarkMentionsReadData =
  | { ids: string[]; all?: never }
  | { all: true; ids?: never };

export type MarkMentionsReadResponse = {
  data: {
    markedRead: number;
    unreadCount: number;
  };
};

/**
 * Data for creating a community post
 */
export type CreatePostData = {
  /** Post content (supports markdown) */
  content: string;
  /** Category for the post */
  category?: string;
  /** Customer external IDs to mention */
  mentions?: string[];
};

/**
 * Data for updating a community post
 */
export type UpdatePostData = {
  /** Post content (supports markdown) */
  content?: string;
  /** Category for the post */
  category?: string;
  /** Customer external IDs; only newly recorded mentions notify. */
  mentions?: string[];
};

export type UpdateCommentData = {
  content: string;
  /** Customer external IDs; repeated edits do not notify twice. */
  mentions?: string[];
};

export type DeleteCommentOptions = {
  /** Keep others' replies using an empty-content deleted parent. Defaults to false for compatibility. */
  preserveReplies?: boolean;
};

/**
 * Data for creating a comment
 */
export type CreateCommentData = {
  /** Comment content */
  content: string;
  /** Parent comment ID for replies */
  parentId?: string;
  /** Customer external IDs to mention */
  mentions?: string[];
};

export type VoiceStatus = 'idle' | 'connecting' | 'live' | 'ending' | 'ended';
export type VoiceEndReason = 'user' | 'idle' | 'time' | 'server' | 'connection' | 'error';
export type VoiceSpeaker = 'user' | 'assistant';

export type VoiceCaptionSegment =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'timestamp'; readonly text: string; readonly seconds: number };

export interface VoiceCaptionTurn {
  readonly id: string;
  readonly speaker: VoiceSpeaker;
  readonly text: string;
  /** Milliseconds since the Unix epoch. */
  readonly startedAt: number;
  readonly updatedAt: number;
  readonly segments: readonly VoiceCaptionSegment[];
}

/** Normalized RMS amplitudes (0–1), not perceived loudness. */
export interface VoiceAudioLevels {
  input: number;
  output: number;
}

export interface VoicePlaybackState {
  playing: boolean;
  /** Video position in seconds; must be finite and non-negative. */
  currentTime: number;
}

export interface VoiceSessionOptions {
  videoId: string;
  /** Viewer UUID or customer external ID. */
  viewer?: string;
  viewerProfile?: string | Record<string, string | number | boolean>;
  onStatus?: (status: VoiceStatus) => void;
  /** Immutable snapshots; timestamps are included in each turn's segments. */
  onCaptions?: (turns: readonly VoiceCaptionTurn[]) => void;
  onEnded?: (reason: VoiceEndReason) => void;
  /** Also receives non-fatal provider errors. Setup failures reject start(). */
  onError?: (error: Error) => void;
}

/** Single-use browser session. Creating a session does not request microphone access. */
export interface VoiceSession {
  readonly status: VoiceStatus;
  readonly sessionId: string | null;
  readonly muted: boolean;
  /** Call from a user gesture. Resolves when live OR explicitly cancelled; rejects on setup failure. */
  start(): Promise<void>;
  /** Can be set before start(); disables microphone tracks locally. */
  setMuted(muted: boolean): void;
  /** Mutes both directions while the video plays and shares its position with the assistant.
   * Can be set before start(). Preserves the user's microphone mute choice.
   */
  setPlaybackState(state: VoicePlaybackState): void;
  getAudioLevels(): VoiceAudioLevels;
  /** Stops media immediately; waits up to 3s for a close acknowledgement. Idempotent. */
  end(): Promise<void>;
  /** Silent, immediate cleanup for unmount. Also called automatically on pagehide. */
  dispose(): void;
}
