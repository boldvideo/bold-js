import type { AIEvent, AIResponse, AIChatResponse, AIRetrievalResponse, ChatOptions, GetConversationOptions, DeleteConversationOptions, ListConversationsOptions, TokenListConversationsOptions, ConversationList, SearchOptions, RecommendationsOptions, RecommendationsResponse, AskOptions, RecommendOptions, RecommendResponse, Conversation, FeedbackReason, MessageFeedback, ImageInput, MultimodalCapability, AIAccessToken, CreateAIAccessTokenOptions } from './types';
import { camelizeKeys } from '../util/camelize';
import type {
  HistoryOptions, HistoryPage, HistoryDetail, HistoryScope, HistorySearchOptions, HistorySearchResult,
  UnifiedSearchOptions, UnifiedSearchResult,
} from './types';
import { createVoice } from './voice';
import type { AccessTokenManager } from './ai-access-token';

export interface AIConfig {
  baseURL: string;
  headers: Record<string, string>;
  accessToken?: AccessTokenManager;
}

/**
 * Typed error thrown by AI HTTP failures (non-2xx responses or fetch errors).
 * Mirrors ViewerAPIError / CommunityAPIError but adapted for fetch.
 */
export class AIAPIError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly retryable?: boolean;
  readonly originalError?: Error;

  constructor(method: string, url: string, response?: Response, error?: unknown, body?: Record<string, unknown>) {
    let status: number | undefined;
    let message: string;

    if (response) {
      status = response.status;
      message = typeof body?.message === 'string' ? body.message : response.statusText || `HTTP ${response.status}`;
    } else if (error instanceof Error) {
      message = error.message;
    } else if (error !== undefined) {
      message = String(error);
    } else {
      message = 'unknown error';
    }

    super(
      status !== undefined
        ? `${method} ${url} failed (${status}): ${message}`
        : `${method} ${url} failed: ${message}`,
    );
    this.name = 'AIAPIError';
    this.status = status;
    this.code = typeof body?.code === 'string' ? body.code : undefined;
    this.retryable = typeof body?.retryable === 'boolean' ? body.retryable : undefined;
    if (error instanceof Error) this.originalError = error;
  }
}

async function httpError(method: string, url: URL, response: Response): Promise<AIAPIError> {
  const body = await response.json().catch(error => {
    if (error?.name === 'AbortError') throw error;
    return undefined;
  });
  return new AIAPIError(method, url.toString(), response, undefined, body);
}

/**
 * Type guard for `409 ai_access_scope_changed`, thrown when a viewer's
 * entitlements change and they attempt to continue a previously scope-bound
 * conversation. Start a new conversation (omit `conversationId`) to recover.
 */
export function isAccessScopeChangedError(error: unknown): error is AIAPIError {
  return error instanceof AIAPIError && error.status === 409 && error.code === 'ai_access_scope_changed';
}

function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  if (signal.reason !== undefined) throw signal.reason;
  throw new DOMException('The operation was aborted.', 'AbortError');
}

async function withAccessTokenRetry<T>(
  config: AIConfig,
  signal: AbortSignal | undefined,
  request: (headers: Record<string, string>) => Promise<T>,
): Promise<T> {
  const manager = config.accessToken;
  if (!manager) {
    return request(config.headers);
  }

  throwIfAborted(signal);
  const token = await manager.getToken();
  throwIfAborted(signal);

  try {
    return await request({ ...config.headers, Authorization: `Bearer ${token}` });
  } catch (error) {
    if (error instanceof AIAPIError && error.status === 401 && !signal?.aborted) {
      manager.invalidate(token);
      const freshToken = await manager.getToken();
      throwIfAborted(signal);
      return request({ ...config.headers, Authorization: `Bearer ${freshToken}` });
    }
    throw error;
  }
}

/**
 * Parse SSE stream into typed events
 */
async function* parseSSE(response: Response): AsyncIterable<AIEvent> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Response body is not readable');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let ended = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      ended = done;
      
      if (value) {
        buffer += decoder.decode(value, { stream: true });
      }
      
      // When stream ends, flush any remaining buffer
      if (done) {
        buffer += decoder.decode(); // Flush decoder
      }

      const lines = buffer.split(/\r?\n\r?\n/);
      // Keep incomplete chunk in buffer only if stream is still open
      buffer = done ? '' : (lines.pop() || '');

      for (const block of lines) {
        if (!block.trim()) continue;

        const blockLines = block.split(/\r?\n/);
        const dataLine = blockLines.find(l => l.trim().startsWith('data:'));
        if (!dataLine) continue;

        const json = dataLine.trim().slice(5).trim();
        if (!json) continue;

        try {
          const raw = JSON.parse(json);
          const event = camelizeKeys(raw, { preserveMapKeys: ['citation_map'] }) as AIEvent;
          yield event;
          // Terminate on message_complete or error
          if (event.type === 'message_complete' || event.type === 'error') {
            return;
          }
        } catch {
          // Skip malformed events without logging private response content.
        }
      }
      
      if (done) break;
    }
  } finally {
    if (!ended) {
      try {
        await reader.cancel();
      } catch {
        // An aborted/errored body may reject cancellation; preserve the original error.
      }
    }
    reader.releaseLock();
  }
}

/**
 * Build full URL from base and path
 */
function buildURL(baseURL: string, path: string): URL {
  const base = baseURL.endsWith('/') ? baseURL : `${baseURL}/`;
  return new URL(path, base);
}

/** Encode the same per-turn scope in chat bodies and history query values. */
export function chatScopeParams(options: Pick<ChatOptions, 'focus' | 'access'>): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  if (options.focus) {
    params.focus = {
      video_id: options.focus.videoId,
      ...(options.focus.currentTime !== undefined ? { current_time: options.focus.currentTime } : {}),
    };
  }
  if (options.access !== undefined) {
    params.access = {
      ...(options.access.answer !== undefined ? { answer: options.access.answer } : {}),
      ...(options.access.point !== undefined ? { point: options.access.point } : {}),
      ...(options.access.mention !== undefined ? {
        mention: options.access.mention.map(entry => ({
          collection_id: entry.collectionId,
          ...(entry.offer !== undefined ? { offer: entry.offer } : {}),
        })),
      } : {}),
    };
  }
  return params;
}

/**
 * Make streaming request to AI endpoint
 */
async function streamRequest(
  path: string,
  body: Record<string, unknown>,
  config: AIConfig,
  signal?: AbortSignal
): Promise<AsyncIterable<AIEvent>> {
  const url = buildURL(config.baseURL, path);

  const response = await withAccessTokenRetry(config, signal, async headers => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
        ...headers,
      },
      body: JSON.stringify(body),
      signal,
    });

    if (!res.ok) {
      throw await httpError('POST', url, res);
    }

    return res;
  });

  return parseSSE(response);
}

/**
 * Make non-streaming request to AI endpoint
 */
async function jsonRequest<T = AIResponse>(
  path: string,
  body: Record<string, unknown> | undefined,
  config: AIConfig,
  method: 'POST' | 'DELETE' = 'POST',
  signal?: AbortSignal,
  useAccessToken = true
): Promise<T> {
  const url = buildURL(config.baseURL, path);
  const effectiveConfig = useAccessToken ? config : { baseURL: config.baseURL, headers: config.headers };

  return withAccessTokenRetry(effectiveConfig, signal, async headers => {
    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
      signal,
    });

    if (!response.ok) {
      throw await httpError(method, url, response);
    }

    if (response.status === 204) return undefined as T;

    const raw = await response.json();
    return camelizeKeys(raw, { preserveMapKeys: ['citation_map'] }) as T;
  });
}

function appendConversationQueryParams(
  url: URL,
  options?: GetConversationOptions & Pick<ListConversationsOptions, 'limit' | 'offset'>
): void {
  if (options?.viewer !== undefined) url.searchParams.set('viewer', options.viewer);
  if (options?.limit !== undefined) url.searchParams.set('limit', String(options.limit));
  if (options?.offset !== undefined) url.searchParams.set('offset', String(options.offset));
  for (const [key, value] of Object.entries(chatScopeParams(options ?? {}))) {
    url.searchParams.set(key, JSON.stringify(value));
  }
}

/**
 * Make GET request to AI endpoint
 */
async function getRequest<T>(
  path: string,
  config: AIConfig,
  options?: GetConversationOptions & TokenListConversationsOptions & HistoryOptions
): Promise<T> {
  const url = buildURL(config.baseURL, path);
  appendConversationQueryParams(url, options);
  if (options?.cursor !== undefined) url.searchParams.set('cursor', options.cursor);
  if (options?.videoId !== undefined) url.searchParams.set('video_id', options.videoId);

  return withAccessTokenRetry(config, options?.signal, async headers => {
    const response = await fetch(url, {
      method: 'GET',
      signal: options?.signal,
      headers: {
        'Accept': 'application/json',
        ...headers,
      },
    });

    if (!response.ok) {
      throw await httpError('GET', url, response);
    }

    const raw = await response.json();
    return camelizeKeys(raw, { preserveMapKeys: ['citation_map'] }) as T;
  });
}

/**
 * Make DELETE request to AI endpoint
 */
async function deleteRequest(
  path: string,
  config: AIConfig,
  options?: DeleteConversationOptions
): Promise<void> {
  const url = buildURL(config.baseURL, path);
  appendConversationQueryParams(url, options);

  await withAccessTokenRetry(config, undefined, async headers => {
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Accept': 'application/json',
        ...headers,
      },
    });

    if (!response.ok) {
      throw await httpError('DELETE', url, response);
    }
  });
}

/**
 * Encode a Blob to a raw base64 string (no data URL prefix).
 * Isomorphic: prefers FileReader.readAsDataURL when available, falls back to
 * arrayBuffer() + btoa() for environments without FileReader (Node, Deno, edge).
 */
async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        if (typeof result !== 'string') {
          reject(new Error('FileReader did not produce a string result'));
          return;
        }
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
      reader.readAsDataURL(blob);
    });
  }

  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  // Avoid `String.fromCharCode(...bytes)` — splat blows up for large buffers.
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + CHUNK)) as number[],
    );
  }
  if (typeof btoa === 'undefined') {
    throw new Error('Cannot encode image: neither FileReader nor btoa is available');
  }
  return btoa(binary);
}

/**
 * Normalize an ImageInput to the snake_case wire shape the server expects.
 * Pre-encoded items are renamed in place; File/Blob are encoded via blobToBase64.
 */
async function encodeImageInput(
  img: ImageInput,
): Promise<{ type: 'base64'; media_type: string; data: string }> {
  if (!(img instanceof Blob) && typeof img === 'object' && 'mediaType' in img) {
    return { type: 'base64', media_type: img.mediaType, data: img.data };
  }
  // File | Blob
  const blob = img as Blob;
  const mediaType = blob.type || 'image/png';
  const data = await blobToBase64(blob);
  return { type: 'base64', media_type: mediaType, data };
}

/**
 * Convert a File or Blob into an ImageInput ready to drop into `images: [...]`.
 * Returns the camelCase shape (`mediaType`); the wire rename happens during
 * request building.
 */
async function imageFromFile(file: File | Blob): Promise<ImageInput> {
  const mediaType = file.type || 'image/png';
  const data = await blobToBase64(file);
  return { type: 'base64', mediaType, data };
}

type CanvasLike =
  | HTMLCanvasElement
  | OffscreenCanvas
  | {
      toBlob?: (cb: (b: Blob | null) => void, type?: string, quality?: number) => void;
      convertToBlob?: (options?: { type?: string; quality?: number }) => Promise<Blob>;
    };

/**
 * Convert a canvas (HTMLCanvasElement, OffscreenCanvas, or any object exposing
 * toBlob / convertToBlob) to an ImageInput.
 */
async function imageFromCanvas(
  canvas: CanvasLike,
  options?: { type?: string; quality?: number },
): Promise<ImageInput> {
  const type = options?.type ?? 'image/png';
  const quality = options?.quality;

  const c = canvas as {
    toBlob?: (cb: (b: Blob | null) => void, type?: string, quality?: number) => void;
    convertToBlob?: (o?: { type?: string; quality?: number }) => Promise<Blob>;
  };

  let blob: Blob | null;
  if (typeof c.convertToBlob === 'function') {
    blob = await c.convertToBlob({ type, quality });
  } else if (typeof c.toBlob === 'function') {
    blob = await new Promise<Blob | null>((resolve) =>
      c.toBlob!((b) => resolve(b), type, quality),
    );
  } else {
    throw new TypeError(
      'imageFromCanvas: canvas must expose toBlob() or convertToBlob()',
    );
  }

  if (!blob) {
    throw new Error('imageFromCanvas: canvas produced no blob');
  }

  return imageFromFile(blob);
}

/**
 * Pure validator that checks a File/Blob against the multimodal capability
 * limits the caller fetched from `bold.settings()`. Returns `{ valid: true }`
 * when limits are missing, disabled, or do not constrain media types.
 */
function validateImage(
  file: File | Blob,
  limits: MultimodalCapability,
): { valid: boolean; error?: string } {
  if (!limits || limits.enabled === false) return { valid: true };
  const accepted = limits.acceptedMediaTypes;
  if (!accepted || accepted.length === 0) return { valid: true };
  const mediaType = file.type || '';
  if (!accepted.includes(mediaType)) {
    return {
      valid: false,
      error: `Unsupported media type "${mediaType || '(unknown)'}". Accepted: ${accepted.join(', ')}`,
    };
  }
  return { valid: true };
}

/**
 * AI client interface for type-safe method overloading
 */
export interface AIClient {
  /** Browser voice sessions. The factory is synchronous; call session.start() from a user gesture. */
  voice: ReturnType<typeof createVoice>;

  /**
   * Chat - Conversational AI for Q&A
   * 
   * `focus` uses library chat with a video-first answer. Without focus, `videoId`
   * keeps the legacy video-only route. Otherwise searches your entire library.
   *
   * @example
   * // Library-wide Q&A
   * const stream = await bold.ai.chat({ prompt: "How do I price my SaaS?" });
   * for await (const event of stream) {
   *   if (event.type === "text_delta") process.stdout.write(event.delta);
   * }
   *
   * @example
   * // Video-scoped Q&A
   * const stream = await bold.ai.chat({ videoId: "vid_xyz", prompt: "What does she mean?" });
   *
   * @example
   * // Non-streaming
   * const response = await bold.ai.chat({ prompt: "How do I price my SaaS?", stream: false });
   * console.log(response.content);
   *
   * @example
   * // Cancel from a Stop button or when leaving the page.
   * const controller = new AbortController();
   * const stream = await bold.ai.chat({ prompt: "Explain pricing", signal: controller.signal });
   * controller.abort(); // Pending requests/reads reject with AbortError.
   */
  chat(options: ChatOptions & { stream: false; synthesize: false }): Promise<AIRetrievalResponse>;
  chat(options: ChatOptions & { stream: false; synthesize?: true; focus?: never; access?: never }): Promise<AIResponse>;
  chat(options: ChatOptions & { stream: false; synthesize?: true }): Promise<AIChatResponse>;
  chat(options: ChatOptions & { stream: false }): Promise<AIChatResponse | AIRetrievalResponse>;
  chat(options: ChatOptions & { stream?: true }): Promise<AsyncIterable<AIEvent>>;
  chat(options: ChatOptions & { synthesize?: true; focus?: never; access?: never }): Promise<AsyncIterable<AIEvent> | AIResponse>;
  chat(options: ChatOptions & { synthesize?: true }): Promise<AsyncIterable<AIEvent> | AIChatResponse>;
  chat(options: ChatOptions): Promise<AsyncIterable<AIEvent> | AIChatResponse | AIRetrievalResponse>;

  /**
   * @deprecated Use chat() instead. Will be removed in a future version.
   */
  ask(options: AskOptions & { stream: false; synthesize: false }): Promise<AIRetrievalResponse>;
  ask(options: AskOptions & { stream: false; synthesize?: true; focus?: never; access?: never }): Promise<AIResponse>;
  ask(options: AskOptions & { stream: false; synthesize?: true }): Promise<AIChatResponse>;
  ask(options: AskOptions & { stream: false }): Promise<AIChatResponse | AIRetrievalResponse>;
  ask(options: AskOptions & { stream?: true }): Promise<AsyncIterable<AIEvent>>;
  ask(options: AskOptions & { synthesize?: true; focus?: never; access?: never }): Promise<AsyncIterable<AIEvent> | AIResponse>;
  ask(options: AskOptions & { synthesize?: true }): Promise<AsyncIterable<AIEvent> | AIChatResponse>;
  ask(options: AskOptions): Promise<AsyncIterable<AIEvent> | AIChatResponse | AIRetrievalResponse>;

  /**
   * @deprecated Use chat() instead. Will be removed in a future version.
   */
  coach(options: AskOptions & { stream: false; synthesize: false }): Promise<AIRetrievalResponse>;
  coach(options: AskOptions & { stream: false; synthesize?: true; focus?: never; access?: never }): Promise<AIResponse>;
  coach(options: AskOptions & { stream: false; synthesize?: true }): Promise<AIChatResponse>;
  coach(options: AskOptions & { stream: false }): Promise<AIChatResponse | AIRetrievalResponse>;
  coach(options: AskOptions & { stream?: true }): Promise<AsyncIterable<AIEvent>>;
  coach(options: AskOptions & { synthesize?: true; focus?: never; access?: never }): Promise<AsyncIterable<AIEvent> | AIResponse>;
  coach(options: AskOptions & { synthesize?: true }): Promise<AsyncIterable<AIEvent> | AIChatResponse>;
  coach(options: AskOptions): Promise<AsyncIterable<AIEvent> | AIChatResponse | AIRetrievalResponse>;

  /**
   * Search - Semantic search with light synthesis
   *
   * @example
   * const stream = await bold.ai.search({ prompt: "pricing strategies", limit: 10 });
   * for await (const event of stream) {
   *   if (event.type === "sources") console.log("Found:", event.sources.length, "results");
   * }
   */
  search(options: SearchOptions & { stream: false }): Promise<AIResponse>;
  search(options: SearchOptions & { stream?: true }): Promise<AsyncIterable<AIEvent>>;
  search(options: SearchOptions): Promise<AsyncIterable<AIEvent> | AIResponse>;


  /**
   * Recommendations - AI-powered video recommendations
   *
   * @example
   * // Streaming (default)
   * const stream = await bold.ai.recommendations({ topics: ["sales", "negotiation"] });
   * for await (const event of stream) {
   *   if (event.type === "recommendations") console.log(event.recommendations);
   * }
   *
   * @example
   * // Non-streaming
   * const response = await bold.ai.recommendations({ topics: ["sales"], stream: false });
   * console.log(response.guidance);
   */
  recommendations(options: RecommendationsOptions & { stream: false }): Promise<RecommendationsResponse>;
  recommendations(options: RecommendationsOptions & { stream?: true }): Promise<AsyncIterable<AIEvent>>;
  recommendations(options: RecommendationsOptions): Promise<AsyncIterable<AIEvent> | RecommendationsResponse>;

  /**
   * @deprecated Use recommendations() instead. Will be removed in a future version.
   */
  recommend(options: RecommendOptions & { stream: false }): Promise<RecommendResponse>;
  recommend(options: RecommendOptions & { stream?: true }): Promise<AsyncIterable<AIEvent>>;
  recommend(options: RecommendOptions): Promise<AsyncIterable<AIEvent> | RecommendResponse>;

  /**
   * Get conversation history by ID
   *
   * @example
   * const conversation = await bold.ai.getConversation("550e8400-e29b-41d4-a716-446655440000");
   * for (const msg of conversation.messages) {
   *   console.log(`${msg.role}: ${msg.content}`);
   * }
   */
  getConversation(conversationId: string, options?: GetConversationOptions): Promise<Conversation>;

  /**
   * List a viewer's conversations, newest first, within the credential's visibility.
   * Call on the server with a server-only API key. Verified AI access keys are not supported.
   *
   * @example
   * // Server only. Derive viewer from your authenticated session.
   * const serverBold = createClient(process.env.BOLD_API_KEY!);
   * const page = await serverBold.ai.listConversations({ viewer, limit: 20, offset: 0 });
   * for (const conversation of page.conversations) {
   *   console.log(conversation.conversationId, conversation.title, conversation.preview);
   * }
   * const nextOffset = page.pagination.hasMore
   *   ? page.pagination.offset + page.pagination.limit
   *   : null;
   */
  listConversations(options: ListConversationsOptions): Promise<ConversationList>;

  /** List eligible video and library conversations together. */
  listHistory(options: HistoryOptions & HistoryScope): Promise<HistoryPage>;
  /** Open a conversation by ID with the viewer's current grants. */
  getHistory(id: string, options: HistoryScope & { signal?: AbortSignal }): Promise<HistoryDetail>;
  /** Find a title, question or reply without generating an answer. */
  searchHistory(options: HistorySearchOptions & HistoryScope): Promise<HistorySearchResult>;
  /** Omit viewer and access for public library search. */
  searchUnified(options: UnifiedSearchOptions & (HistoryScope | { viewer?: never; access?: never })): Promise<UnifiedSearchResult>;

  /**
   * Delete a library chat conversation by ID.
   * With a `getAccessToken` client, no viewer/access options are required.
   */
  deleteConversation(conversationId: string, options?: DeleteConversationOptions): Promise<void>;

  /**
   * Server-only: mint a short-lived signed AI access token (`bat_...`) for one
   * authenticated viewer and their explicit collection entitlements.
   * Requires a server API key with verified AI access enabled.
   */
  createAccessToken(options: CreateAIAccessTokenOptions): Promise<AIAccessToken>;

  /**
   * Clear any cached AI access token returned by `getAccessToken`.
   * Call when the viewer signs out or their entitlements change.
   */
  clearAccessToken(): void;

  /**
   * Force-refresh the cached AI access token via `getAccessToken` and return it.
   * Throws if `getAccessToken` is not configured on this client.
   */
  refreshAccessToken(): Promise<string>;

  /** Rate an assistant message. */
  rateMessage(messageId: string, feedback: { rating: 'up' | 'down'; reasons?: FeedbackReason[]; note?: string }): Promise<MessageFeedback>;

  /** Remove an assistant message's rating. */
  clearRating(messageId: string): Promise<void>;

  /**
   * Convert a File or Blob into a base64 ImageInput payload for use with
   * `images: [...]` on chat / ask / coach / search.
   */
  imageFromFile(file: File | Blob): Promise<ImageInput>;

  /**
   * Convert an HTMLCanvasElement / OffscreenCanvas (or any object exposing
   * toBlob / convertToBlob) into a base64 ImageInput payload.
   */
  imageFromCanvas(
    canvas:
      | HTMLCanvasElement
      | OffscreenCanvas
      | {
          toBlob?: (cb: (b: Blob | null) => void, type?: string, quality?: number) => void;
          convertToBlob?: (options?: { type?: string; quality?: number }) => Promise<Blob>;
        },
    options?: { type?: string; quality?: number },
  ): Promise<ImageInput>;

  /**
   * Pure client-side validator. Pass the multimodal limits from
   * `(await bold.settings()).data.account.multimodal`. Returns `{ valid: true }`
   * when limits are missing or disabled.
   */
  validateImage(
    file: File | Blob,
    limits: MultimodalCapability,
  ): { valid: boolean; error?: string };
}

/**
 * AI client returned when `getAccessToken` is configured.
 * `listConversations()` infers the viewer and access grants from the signed token.
 */
export interface TokenAIClient extends Omit<AIClient, 'listConversations' | 'listHistory' | 'getHistory' | 'searchHistory' | 'searchUnified'> {
  listConversations(options?: TokenListConversationsOptions): Promise<ConversationList>;
  listHistory(options?: HistoryOptions): Promise<HistoryPage>;
  getHistory(id: string, options?: { signal?: AbortSignal }): Promise<HistoryDetail>;
  searchHistory(options: HistorySearchOptions): Promise<HistorySearchResult>;
  searchUnified(options: UnifiedSearchOptions): Promise<UnifiedSearchResult>;
}

/**
 * Create AI methods bound to client config
 */
export function createAI(config: AIConfig): AIClient {
  async function chat(options: ChatOptions): Promise<AsyncIterable<AIEvent> | AIChatResponse | AIRetrievalResponse> {
    const isVideoScoped = !options.focus && !!options.videoId;
    
    const basePath = isVideoScoped
      ? `ai/videos/${options.videoId}/chat`
      : 'ai/chat';
    
    const path = options.conversationId
      ? `${basePath}/${options.conversationId}`
      : basePath;

    const body: Record<string, unknown> = { prompt: options.prompt };
    if (!options.conversationId && options.starter) body.starter = options.starter;
    if (options.requestId !== undefined) body.request_id = options.requestId;
    if (options.channel !== undefined) body.channel = options.channel;
    if (options.clientName !== undefined) body.client_name = options.clientName;
    if (options.clientVersion !== undefined) body.client_version = options.clientVersion;
    if (options.collectionId) body.collection_id = options.collectionId;
    if (options.collectionIds !== undefined) body.collection_ids = options.collectionIds;
    if (options.viewer !== undefined) body.viewer = options.viewer;
    if (options.viewerProfile !== undefined) body.viewer_profile = options.viewerProfile;
    if (options.synthesize !== undefined) body.synthesize = options.synthesize;
    Object.assign(body, chatScopeParams(options));
    if (options.tags) body.tags = options.tags;
    if (isVideoScoped && options.currentTime !== undefined) {
      body.current_time = options.currentTime;
    }
    if (options.images?.length) {
      body.images = await Promise.all(options.images.map(encodeImageInput));
    }

    if (options.stream === false) {
      body.stream = false;
      return jsonRequest<AIChatResponse | AIRetrievalResponse>(path, body, config, 'POST', options.signal);
    }

    return streamRequest(path, body, config, options.signal);
  }

  async function ask(options: AskOptions): Promise<AsyncIterable<AIEvent> | AIChatResponse | AIRetrievalResponse> {
    return chat(options);
  }

  async function coach(options: AskOptions): Promise<AsyncIterable<AIEvent> | AIChatResponse | AIRetrievalResponse> {
    return chat(options);
  }

  async function search(options: SearchOptions): Promise<AsyncIterable<AIEvent> | AIResponse> {
    const path = 'ai/search';

    const body: Record<string, unknown> = { prompt: options.prompt };
    if (options.requestId !== undefined) body.request_id = options.requestId;
    if (options.channel !== undefined) body.channel = options.channel;
    if (options.clientName !== undefined) body.client_name = options.clientName;
    if (options.clientVersion !== undefined) body.client_version = options.clientVersion;
    if (options.searchMode !== undefined) body.search_mode = options.searchMode;
    if (options.limit) body.limit = options.limit;
    if (options.collectionId) body.collection_id = options.collectionId;
    if (options.videoId) body.video_id = options.videoId;
    if (options.tags) body.tags = options.tags;
    if (options.context) body.context = options.context;
    if (options.images?.length) {
      body.images = await Promise.all(options.images.map(encodeImageInput));
    }

    if (options.stream === false) {
      body.stream = false;
      return jsonRequest(path, body, config, 'POST', options.signal);
    }

    return streamRequest(path, body, config, options.signal);
  }

  async function recommendations(options: RecommendationsOptions): Promise<AsyncIterable<AIEvent> | RecommendationsResponse> {
    const path = 'ai/recommendations';

    const body: Record<string, unknown> = { topics: options.topics };
    if (options.limit) body.limit = options.limit;
    if (options.collectionId) body.collection_id = options.collectionId;
    if (options.tags) body.tags = options.tags;
    if (options.includeGuidance !== undefined) body.include_guidance = options.includeGuidance;
    if (options.context) body.context = options.context;

    if (options.stream === false) {
      body.stream = false;
      return jsonRequest<RecommendationsResponse>(path, body, config);
    }

    return streamRequest(path, body, config);
  }

  async function recommend(options: RecommendOptions): Promise<AsyncIterable<AIEvent> | RecommendResponse> {
    return recommendations(options);
  }

  async function getConversation(conversationId: string, options?: GetConversationOptions): Promise<Conversation> {
    if (!conversationId) {
      throw new Error('conversationId is required');
    }
    return getRequest<Conversation>(
      `ai/chat/${encodeURIComponent(conversationId)}`,
      config,
      config.accessToken ? undefined : options,
    );
  }

  async function listConversations(
    options?: ListConversationsOptions | TokenListConversationsOptions,
  ): Promise<ConversationList> {
    if (config.accessToken) {
      const page = await getRequest<ConversationList>('ai/chat', config, {
        limit: options?.limit,
        offset: options?.offset,
      });
      return {
        ...page,
        conversations: page.conversations.map(item => ({
          ...item,
          video: item.video ?? null,
        })),
      };
    }
    return getRequest<ConversationList>('ai/conversations', config, options as ListConversationsOptions);
  }

  function historyScope({ viewer, access }: Partial<HistoryScope>): Partial<HistoryScope> {
    return config.accessToken ? {} : { viewer, access };
  }

  function listHistory(options: HistoryOptions & Partial<HistoryScope> = {}) {
    const { limit, cursor, videoId, signal } = options;
    return getRequest<HistoryPage>('ai/history', config, {
      ...historyScope(options), limit, cursor, videoId, signal,
    });
  }

  async function getHistory(id: string, options: Partial<HistoryScope> & { signal?: AbortSignal } = {}) {
    if (!id || id === '.' || id === '..') throw new Error('A conversation ID is required');
    return getRequest<HistoryDetail>(`ai/history/${encodeURIComponent(id)}`, config, {
      ...historyScope(options), signal: options.signal,
    });
  }

  function keywordParams(options: HistorySearchOptions & Partial<HistoryScope>) {
    const { viewer, access } = historyScope(options);
    const { query, videoId, limit, offset } = options;
    return { query, video_id: videoId, limit, offset, viewer, ...chatScopeParams({ access }) };
  }

  function searchHistory(options: HistorySearchOptions & Partial<HistoryScope>) {
    return jsonRequest<HistorySearchResult>('ai/history/search', keywordParams(options), config, 'POST', options.signal);
  }

  function searchUnified(options: UnifiedSearchOptions & Partial<HistoryScope>) {
    const { sources, preview, requestId, signal } = options;
    return jsonRequest<UnifiedSearchResult>('search/unified', {
      ...keywordParams(options), sources, preview, request_id: requestId,
    }, config, 'POST', signal);
  }

  async function deleteConversation(conversationId: string, options?: DeleteConversationOptions): Promise<void> {
    if (!conversationId) {
      throw new Error('conversationId is required');
    }
    await deleteRequest(
      `ai/chat/${encodeURIComponent(conversationId)}`,
      config,
      config.accessToken ? undefined : options,
    );
  }

  async function createAccessToken(options: CreateAIAccessTokenOptions): Promise<AIAccessToken> {
    if (!config.headers.Authorization) {
      throw new Error('createAccessToken requires a server API key passed to createClient(apiKey)');
    }
    if (!options?.viewer || typeof options.viewer !== 'string') {
      throw new Error('viewer is required');
    }

    const scope = chatScopeParams({ access: options.access ?? {} });
    const body: Record<string, unknown> = {
      viewer: options.viewer,
      access: scope.access ?? {},
    };
    if (options.ttlSeconds !== undefined) {
      body.ttl_seconds = options.ttlSeconds;
    }

    return jsonRequest<AIAccessToken>('ai/tokens', body, config, 'POST', options.signal, false);
  }

  function clearAccessToken(): void {
    config.accessToken?.clear();
  }

  async function refreshAccessToken(): Promise<string> {
    if (!config.accessToken) {
      throw new Error('getAccessToken is not configured on this client');
    }
    return config.accessToken.getToken({ forceRefresh: true });
  }

  async function rateMessage(messageId: string, feedback: { rating: 'up' | 'down'; reasons?: FeedbackReason[]; note?: string }): Promise<MessageFeedback> {
    const response = await jsonRequest<{ data: MessageFeedback }>(
      `ai/messages/${encodeURIComponent(messageId)}/feedback`, feedback, config,
    );
    return response.data;
  }

  async function clearRating(messageId: string): Promise<void> {
    await jsonRequest<void>(`ai/messages/${encodeURIComponent(messageId)}/feedback`, undefined, config, 'DELETE');
  }

  return {
    voice: createVoice(config),
    chat: chat as AIClient['chat'],
    ask: ask as AIClient['ask'],
    coach: coach as AIClient['coach'],
    search: search as AIClient['search'],
    recommendations: recommendations as AIClient['recommendations'],
    recommend: recommend as AIClient['recommend'],
    getConversation,
    listConversations: listConversations as AIClient['listConversations'],
    listHistory,
    getHistory,
    searchHistory,
    searchUnified,
    deleteConversation,
    createAccessToken,
    clearAccessToken,
    refreshAccessToken,
    rateMessage,
    clearRating,
    imageFromFile,
    imageFromCanvas,
    validateImage,
  };
}
