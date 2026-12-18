import {
  createClient,
  isAccessScopeChangedError,
  AIAPIError,
  type AccessTokenClientOptions,
  type AIAccessToken,
  type AIAccessTokenResult,
  type BoldClient,
  type BoldTokenClient,
  type ConversationList,
  type CreateAIAccessTokenOptions,
  type DeleteConversationOptions,
  type GetAIAccessToken,
  type TokenAIClient,
  type TokenListConversationsOptions,
} from '../src/index';

const serverClient: BoldClient = createClient('server-api-key');

async function serverMinting(): Promise<AIAccessToken> {
  const scope = { viewer: 'viewer-1', access: { answer: ['course'] } };
  await serverClient.ai.listHistory(scope);
  await serverClient.ai.getHistory('c', scope);
  await serverClient.ai.searchHistory({ ...scope, query: 'budget' });
  await serverClient.ai.searchUnified({ query: 'budget' });
  // @ts-expect-error A trusted viewer read needs explicit current grants.
  await serverClient.ai.listHistory({ viewer: 'viewer-1' });
  // @ts-expect-error A personal search also needs current grants.
  await serverClient.ai.searchUnified({ viewer: 'viewer-1', query: 'budget' });
  const options: CreateAIAccessTokenOptions = {
    viewer: 'viewer-1',
    access: {
      answer: ['col-1'],
      point: ['col-2'],
      mention: [{ collectionId: 'col-3', offer: 'pro-membership' }],
    },
    ttlSeconds: 1800,
  };
  const minted: AIAccessToken = await serverClient.ai.createAccessToken(options);
  const token: string = minted.token;
  const expiresAt: string = minted.expiresAt;
  const expiresIn: number = minted.expiresIn;
  void [token, expiresAt, expiresIn];

  const deleteOpts: DeleteConversationOptions = {
    viewer: 'viewer-1',
    access: { answer: ['col-1'] },
    focus: { videoId: 'vid-1' },
  };
  await serverClient.ai.deleteConversation('conv-1', deleteOpts);
  return minted;
}

const provider: GetAIAccessToken = async (): Promise<AIAccessTokenResult> => ({
  token: 'bat_token',
  expiresAt: '2026-12-08T12:00:00Z',
});

const tokenClientOptions: AccessTokenClientOptions = {
  getAccessToken: provider,
};

const browserClient: BoldTokenClient = createClient(tokenClientOptions);
const hybridClient: BoldTokenClient = createClient('public-api-key', {
  getAccessToken: () => 'bat_plain',
});

async function browserUsage(): Promise<void> {
  const ai: TokenAIClient = browserClient.ai;
  const page = await ai.listHistory({ videoId: 'v', limit: 5 });
  const first = page.conversations[0];
  if (page.pagination.nextCursor) await ai.listHistory({ cursor: page.pagination.nextCursor, videoId: 'v' });
  // @ts-expect-error History pages use cursors.
  await ai.listHistory({ offset: 1 });
  if (first?.starter?.kind === 'learning_tool') first.starter.tool.toUpperCase();
  const matches = await ai.searchHistory({ query: 'budget', offset: 5 });
  for (const hit of matches.items) {
    const detail = await ai.getHistory(hit.conversationId);
    const canReply: boolean = detail.canContinue;
    void canReply;
    detail.messages.find(message => message.id === hit.messageId);
  }
  const { groups, interactionId } = await ai.searchUnified({ query: 'budget', sources: ['moments', 'attachments'] });
  const submitted: string | null = interactionId;
  void submitted;
  const seekTime: number | null | undefined = groups.videos?.items[0]?.startSeconds;
  void seekTime;
  groups.moments?.items[0]?.startSeconds.toFixed();
  groups.attachments?.items[0]?.attachmentId.toUpperCase();
  // @ts-expect-error Browser identity comes from the signed token.
  await ai.listHistory({ viewer: 'other' });
  // @ts-expect-error Browser grants come from the signed token.
  await ai.searchUnified({ query: 'budget', access: {} });
  // @ts-expect-error A learning tool needs its action.
  await ai.chat({ prompt: 'Quiz me', starter: { kind: 'learning_tool' } });
  const page1: ConversationList = await ai.listConversations();
  const listOpts: TokenListConversationsOptions = { limit: 10, offset: 0 };
  const page2: ConversationList = await ai.listConversations(listOpts);
  const conv = await ai.getConversation('conv-1');
  await ai.deleteConversation('conv-1');
  ai.clearAccessToken();
  const refreshed: string = await ai.refreshAccessToken();

  try {
    const stream = await hybridClient.ai.chat({ prompt: 'Hello' });
    for await (const event of stream) {
      if (event.type === 'pointers') {
        void event.pointers[0]?.canonicalUrl;
      }
      if (event.type === 'locked_matches') {
        void event.lockedMatches[0]?.offer;
      }
    }
  } catch (error) {
    if (isAccessScopeChangedError(error)) {
      const apiErr: AIAPIError = error;
      void apiErr.code;
    }
  }

  // @ts-expect-error Token-scoped listConversations does not accept viewer.
  await ai.listConversations({ viewer: 'viewer-1' });

  void [page1, page2, conv, refreshed];
}

void [serverMinting, browserUsage];
