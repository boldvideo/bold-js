import axios from "axios";

import { fetchVideo, fetchVideos, fetchTranscriptVtt, searchVideos, fetchSettings, fetchPlaylist, fetchPlaylists } from './fetchers'
import { fetchViewers, fetchViewer, lookupViewer, createViewer, findOrCreateViewer, updateViewer, fetchViewerProgress, fetchProgress, saveProgress, completeProgress, resetProgress } from './viewers'
import { requestOptions } from './request-options'
import { searchCommunity, listPosts, getPost, createPost, updatePost, setPostPinned, deletePost, reactToPost, createComment, updateComment, deleteComment, reactToComment, listMentions, unreadMentionCount, markMentionsRead } from './community'
import { trackEvent, trackPageView, trackEngagement } from './tracking'
import { createAI, type AIClient, type AIConfig, type TokenAIClient } from './ai'
import { createAccessTokenManager } from './ai-access-token'
import { DEFAULT_API_BASE_URL } from './constants'
import { createNotifications } from './notifications'
import { createSessionManagement } from './session-management'
import { createConversationStarters } from './conversation-starters'
import { createMcp } from './mcp'
import type { GetAIAccessToken, RequestOptions } from './types'

export type ClientOptions = RequestOptions & {
  baseURL?: string
  debug?: boolean
  headers?: Record<string, string>
  /**
   * Server-only key sent as `X-Bold-Admin-Api-Key` by admin operations. For
   * `community.posts.setPinned`, pass a community moderation key, which can only
   * pin and unpin posts. Never expose it to a browser.
   */
  adminApiKey?: string
  /**
   * Callback returning a short-lived signed AI access token (`bat_...`)
   * minted by your backend. When provided, `bold.ai.*` requests authenticate
   * with `Authorization: Bearer <token>`, cache the token in memory, refresh
   * proactively before expiry, and retry once on HTTP 401.
   */
  getAccessToken?: GetAIAccessToken
}

export type AccessTokenClientOptions = Omit<ClientOptions, 'getAccessToken'> & {
  getAccessToken: GetAIAccessToken
}

function buildClient(apiKey: string | undefined, options: ClientOptions) {
  const { debug = false, headers = {}, getAccessToken } = options;
  const requestHeaders: Record<string, string> = apiKey
    ? { Authorization: apiKey, ...headers }
    : { ...headers };

  const apiClientOptions = {
    ...requestOptions(options),
    baseURL: options.baseURL ?? DEFAULT_API_BASE_URL,
    headers: requestHeaders,
  };

  const apiClient = axios.create(apiClientOptions);

  const userId = [...Array(30)]
    .map(() => Math.random().toString(36)[2])
    .join("");

  const aiConfig: AIConfig = {
    baseURL: apiClientOptions.baseURL,
    headers: apiClientOptions.headers,
    ...(getAccessToken ? { accessToken: createAccessTokenManager(getAccessToken) } : {}),
  };

  return {
    settings: fetchSettings(apiClient),
    videos: {
      list: fetchVideos(apiClient),
      get: fetchVideo(apiClient),
      getTranscriptVtt: fetchTranscriptVtt(apiClient),
      search: searchVideos(apiClient),
    },
    playlists: {
      list: fetchPlaylists(apiClient),
      get: fetchPlaylist(apiClient),
    },
    viewers: {
      list: fetchViewers(apiClient),
      get: fetchViewer(apiClient),
      lookup: lookupViewer(apiClient),
      create: createViewer(apiClient),
      findOrCreate: findOrCreateViewer(apiClient),
      update: updateViewer(apiClient),
      listProgress: fetchViewerProgress(apiClient),
      getProgress: fetchProgress(apiClient),
      saveProgress: saveProgress(apiClient),
      completeProgress: completeProgress(apiClient),
      resetProgress: resetProgress(apiClient),
    },
    notifications: createNotifications(apiClient),
    sessionManagement: createSessionManagement(apiClient),
    conversationStarters: createConversationStarters(apiClient),
    ai: createAI(aiConfig),
    mcp: createMcp(aiConfig),
    community: {
      search: searchCommunity(apiClient),
      mentions: {
        list: listMentions(apiClient),
        unreadCount: unreadMentionCount(apiClient),
        markRead: markMentionsRead(apiClient),
      },
      posts: {
        list: listPosts(apiClient),
        get: getPost(apiClient),
        create: createPost(apiClient),
        update: updatePost(apiClient),
        setPinned: setPostPinned(apiClient, options.adminApiKey),
        delete: deletePost(apiClient),
        react: reactToPost(apiClient),
      },
      comments: {
        create: createComment(apiClient),
        update: updateComment(apiClient),
        delete: deleteComment(apiClient),
        react: reactToComment(apiClient),
      },
    },
    trackEngagement: trackEngagement(apiClient),
    trackEvent: trackEvent(apiClient, userId, { debug }),
    trackPageView: trackPageView(apiClient, userId, { debug }),
  };
}

export type BoldClient = ReturnType<typeof buildClient>;
export type BoldTokenClient = Omit<BoldClient, 'ai'> & { ai: TokenAIClient };

function createClient(options: AccessTokenClientOptions): BoldTokenClient;
function createClient(apiKey: string, options: ClientOptions & { getAccessToken: GetAIAccessToken }): BoldTokenClient;
function createClient(apiKey: string, options?: ClientOptions): BoldClient;
function createClient(
  apiKeyOrOptions: string | AccessTokenClientOptions,
  maybeOptions: ClientOptions = {},
): BoldClient | BoldTokenClient {
  let apiKey: string | undefined;
  let options: ClientOptions;

  if (typeof apiKeyOrOptions === 'object' && apiKeyOrOptions !== null) {
    if (typeof apiKeyOrOptions.getAccessToken !== 'function') {
      throw new Error('API key or getAccessToken is missing or invalid');
    }
    apiKey = undefined;
    options = apiKeyOrOptions;
  } else {
    if (!apiKeyOrOptions || typeof apiKeyOrOptions !== 'string') {
      throw new Error('API key is missing or invalid');
    }
    if (maybeOptions.getAccessToken !== undefined && typeof maybeOptions.getAccessToken !== 'function') {
      throw new TypeError('getAccessToken must be a function');
    }
    apiKey = apiKeyOrOptions;
    options = maybeOptions;
  }

  return buildClient(apiKey, options);
}

export { createClient };
export type { AIClient, TokenAIClient };
