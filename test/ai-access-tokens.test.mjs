import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before, beforeEach } from 'node:test';
import { fileURLToPath } from 'node:url';
import { AIAPIError, createClient, isAccessScopeChangedError } from '../dist/index.js';

const requests = [];
let server;
let baseURL;
let handler;

before(async () => {
  server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : undefined;
    const record = { method: req.method, url: req.url, headers: req.headers, body, raw };
    requests.push(record);
    await handler(req, res, record);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseURL = `http://127.0.0.1:${server.address().port}/api/v1/`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
});

beforeEach(() => {
  requests.length = 0;
  handler = (_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
  };
});

function json(res, status, payload) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(payload));
}

for (const declaration of ['index.d.ts', 'index.d.cts']) {
  test(`AI access token APIs type-check against ${declaration}`, () => {
    const directory = mkdtempSync(join(tmpdir(), 'bold-ai-tokens-'));
    try {
      const fixture = readFileSync(new URL('./ai-access-tokens-types.ts', import.meta.url), 'utf8');
      writeFileSync(
        join(directory, 'ai-access-tokens-types.ts'),
        fixture.replace("'../src/index'", "'@boldvideo/bold-js'"),
      );
      writeFileSync(join(directory, 'tsconfig.json'), JSON.stringify({
        compilerOptions: {
          target: 'es2020',
          module: 'esnext',
          moduleResolution: 'bundler',
          strict: true,
          noEmit: true,
          noUncheckedIndexedAccess: true,
          exactOptionalPropertyTypes: true,
          paths: {
            '@boldvideo/bold-js': [fileURLToPath(new URL(`../dist/${declaration}`, import.meta.url))],
          },
        },
        files: ['ai-access-tokens-types.ts'],
      }));
      execFileSync(process.execPath, [
        fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url)),
        '-p', join(directory, 'tsconfig.json'),
      ], { stdio: 'pipe' });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
}

test('signed history uses a single mixed page, one refresh and direct detail', async () => {
  let token = 0;
  const { ai } = createClient('public-key', { baseURL, getAccessToken: () => 'bat_' + ++token });
  handler = (_req, res, record) => {
    if (requests.length === 1) return json(res, 401, {});
    if (record.url.endsWith('/c2')) {
      return json(res, 200, { conversation_id: 'c2', can_continue: false, messages: [{ id: 'm', content: 'Answer' }] });
    }
    json(res, 200, {
      conversations: [
        { conversation_id: 'c1', video: { id: 'v' }, title: null },
        { conversation_id: 'c2', focus_video: { id: 'v' }, current_time: 0, starter: { kind: 'learning_tool', tool: 'quiz' } },
      ],
      pagination: { next_cursor: 'next', limit: 2, has_more: true },
    });
  };
  const forged = { viewer: 'ignored', access: { answer: ['ignored'] } };
  const page = await ai.listHistory({ ...forged, videoId: 'v', limit: 2, cursor: 'a+b' });
  assert.equal(page.conversations[0].title, null);
  assert.equal(page.conversations[0].starter, undefined);
  assert.equal(page.conversations[1].focusVideo.id, 'v');
  assert.equal(page.conversations[1].starter.tool, 'quiz');
  assert.equal(page.pagination.hasMore, true);
  assert.equal(page.pagination.nextCursor, 'next');
  assert.equal(page.conversations[1].currentTime, 0);
  const thread = await ai.getHistory('c2', forged);
  assert.equal(thread.messages[0].id, 'm');
  assert.equal(thread.canContinue, false);
  assert.deepEqual(requests.map(r => [r.method, r.url, r.headers.authorization]), [
    ['GET', '/api/v1/ai/history?limit=2&cursor=a%2Bb&video_id=v', 'Bearer bat_1'],
    ['GET', '/api/v1/ai/history?limit=2&cursor=a%2Bb&video_id=v', 'Bearer bat_2'],
    ['GET', '/api/v1/ai/history/c2', 'Bearer bat_2'],
  ]);
});

test('history and grouped keyword searches respect signed identity, cancellation and denials', async () => {
  const { ai } = createClient('public-key', { baseURL, getAccessToken: () => 'bat_viewer' });
  const forged = { query: 'runway', viewer: 'ignored', access: { answer: ['ignored'] } };
  handler = (_req, res) => json(res, 200, {
    items: [{ conversation_id: 'c', message_id: 'm', role: 'assistant' }], has_more: false,
  });
  const hits = await ai.searchHistory({ ...forged, videoId: 'v', offset: 10 });
  assert.equal(hits.items[0].messageId, 'm');
  assert.equal(requests[0].url, '/api/v1/ai/history/search');
  assert.deepEqual(requests[0].body, { query: 'runway', video_id: 'v', offset: 10 });
  handler = (_req, res) => json(res, 200, {
    interaction_id: '45579719-737d-4c12-9752-e8b1581ed188',
    groups: { moments: { available: true, items: [{ start_seconds: 45 }], has_more: true } },
  });
  const result = await ai.searchUnified({ ...forged, sources: ['moments'], preview: false, requestId: 'r' });
  assert.equal(result.groups.moments.items[0].startSeconds, 45);
  assert.equal(result.interactionId, '45579719-737d-4c12-9752-e8b1581ed188');
  assert.equal(requests[1].url, '/api/v1/search/unified');
  assert.deepEqual(requests[1].body, { query: 'runway', sources: ['moments'], preview: false, request_id: 'r' });
  handler = (_req, res) => json(res, 409, { code: 'ai_access_scope_changed' });
  await assert.rejects(ai.getHistory('c'), isAccessScopeChangedError);
  handler = (_req, res) => json(res, 403, {});
  await assert.rejects(ai.searchUnified(forged), { status: 403 });
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(ai.listHistory({ signal: abort.signal }), { name: 'AbortError' });
  await assert.rejects(ai.searchHistory({ ...forged, signal: abort.signal }), { name: 'AbortError' });
  assert.equal(requests.length, 4);
  assert.ok(requests.every(r => r.headers.authorization === 'Bearer bat_viewer'));
});

test('a server passes current grants and sends the starter only on the first turn', async () => {
  const { ai } = createClient('server-key', { baseURL });
  const scope = { viewer: 'alice', access: { mention: [{ collectionId: 'course' }] } };
  await ai.listHistory(scope);
  await ai.getHistory('c', { viewer: 'alice', access: {} });
  await ai.searchHistory({ query: 'budget', ...scope });
  await ai.searchUnified({ query: 'plan' });
  const options = { prompt: 'Quiz me', starter: { kind: 'learning_tool', tool: 'quiz' }, stream: false };
  await ai.chat(options);
  await ai.chat({ ...options, conversationId: 'c' });
  const access = { mention: [{ collection_id: 'course' }] };
  const params = new URL(requests[0].url, baseURL).searchParams;
  assert.equal(params.get('viewer'), 'alice');
  assert.deepEqual(JSON.parse(params.get('access')), access);
  assert.equal(new URL(requests[1].url, baseURL).searchParams.get('access'), '{}');
  assert.deepEqual(requests[2].body, { viewer: 'alice', access, query: 'budget' });
  assert.deepEqual(requests[3].body, { query: 'plan' });
  assert.deepEqual(requests[4].body.starter, options.starter);
  assert.equal(requests[5].body.starter, undefined);
  handler = (_req, res) => json(res, 200, { groups: {
    videos: { available: true, items: [{ video_id: 'v', start_seconds: 0 }], has_more: false },
    attachments: { available: false, items: [], has_more: false },
  } });
  const { groups } = await ai.searchUnified({ ...scope, query: 'plan' });
  assert.deepEqual(requests[6].body, { query: 'plan', viewer: 'alice', access });
  assert.equal(groups.videos.items[0].startSeconds, 0);
  assert.equal(groups.attachments.available, false);
});

test('createClient validates arguments for API key and getAccessToken modes', () => {
  assert.throws(() => createClient(''), /API key is missing or invalid/);
  assert.throws(() => createClient({}), /API key or getAccessToken is missing or invalid/);
  assert.throws(
    () => createClient('valid-key', { getAccessToken: 'not-a-fn' }),
    /getAccessToken must be a function/,
  );

  const tokenOnly = createClient({ baseURL, getAccessToken: () => 'bat_only' });
  assert.equal(typeof tokenOnly.ai.chat, 'function');
  assert.equal(typeof tokenOnly.ai.listConversations, 'function');
  assert.equal(typeof tokenOnly.ai.deleteConversation, 'function');
  assert.equal(typeof tokenOnly.ai.clearAccessToken, 'function');
  assert.equal(typeof tokenOnly.ai.refreshAccessToken, 'function');
});

test('createAccessToken mints short-lived tokens with the server API key', async () => {
  handler = (_req, res) => json(res, 200, {
    token: 'bat_signed_token_123',
    expires_at: '2026-12-08T12:30:00Z',
    expires_in: 1800,
  });

  const serverBold = createClient('server-verified-key', { baseURL });
  const minted = await serverBold.ai.createAccessToken({
    viewer: 'member_42',
    access: {
      answer: ['col_a'],
      point: ['col_b'],
      mention: [{ collectionId: 'col_pro', offer: 'pro-plan' }],
    },
    ttlSeconds: 900,
  });

  assert.deepEqual(minted, {
    token: 'bat_signed_token_123',
    expiresAt: '2026-12-08T12:30:00Z',
    expiresIn: 900 === 1800 ? 900 : 1800,
  });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].url, '/api/v1/ai/tokens');
  assert.equal(requests[0].headers.authorization, 'server-verified-key');
  assert.deepEqual(requests[0].body, {
    viewer: 'member_42',
    access: {
      answer: ['col_a'],
      point: ['col_b'],
      mention: [{ collection_id: 'col_pro', offer: 'pro-plan' }],
    },
    ttl_seconds: 900,
  });

  const browserBold = createClient({ baseURL, getAccessToken: () => 'bat_browser' });
  await assert.rejects(
    browserBold.ai.createAccessToken({ viewer: 'member_42', access: {} }),
    /requires a server API key/,
  );
});

test('caches tokens across AI requests, strips duplicate Bearer prefix, and deduplicates concurrent fetches', async () => {
  let tokenCalls = 0;
  handler = (req, res) => {
    if (req.url.startsWith('/api/v1/ai/chat?')) {
      return json(res, 200, {
        conversations: [{
          conversation_id: 'conv-1',
          scope: 'library',
          title: 'Pricing',
          preview: 'How should I price?',
          status: 'active',
          message_count: 2,
          created_at: '2026-12-08T01:00:00Z',
          updated_at: '2026-12-08T01:05:00Z',
          channel: 'portal',
          client: null,
        }],
        pagination: { limit: 10, offset: 0, has_more: false },
      });
    }
    return json(res, 200, {
      conversation_id: 'conv-1',
      messages: [],
      metadata: { original_query: 'Pricing', status: 'active', confidence: 'high', chunks_found: 1 },
      created_at: '2026-12-08T01:00:00Z',
      updated_at: '2026-12-08T01:05:00Z',
    });
  };

  const bold = createClient({
    baseURL,
    getAccessToken: async () => {
      tokenCalls += 1;
      await new Promise(resolve => setTimeout(resolve, 15));
      return {
        token: 'Bearer bat_cached_token',
        expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
      };
    },
  });

  const [list, conv] = await Promise.all([
    bold.ai.listConversations({ limit: 10, offset: 0 }),
    bold.ai.getConversation('conv-1'),
  ]);
  await bold.ai.getConversation('conv-1');

  assert.equal(tokenCalls, 1);
  assert.equal(requests.length, 3);
  for (const req of requests) {
    assert.equal(req.headers.authorization, 'Bearer bat_cached_token');
  }

  // listConversations routes to GET /api/v1/ai/chat without viewer/access params and normalizes video: null
  const listReq = requests.find(r => r.url.startsWith('/api/v1/ai/chat?'));
  assert.equal(listReq.url, '/api/v1/ai/chat?limit=10&offset=0');
  assert.equal(list.conversations[0].video, null);
  assert.equal(conv.conversationId, 'conv-1');
});

test('proactively refreshes tokens before expiry and supports clearAccessToken / refreshAccessToken', async () => {
  let counter = 0;
  handler = (_req, res) => json(res, 200, {
    conversations: [],
    pagination: { limit: 20, offset: 0, has_more: false },
  });

  const bold = createClient({
    baseURL,
    getAccessToken: () => {
      counter += 1;
      // Token 1 expires immediately (in 0s) so the next request must refresh proactively.
      const expiresIn = counter === 1 ? 0 : 1800;
      return { token: `bat_seq_${counter}`, expiresIn };
    },
  });

  await bold.ai.listConversations();
  await bold.ai.listConversations();
  await bold.ai.listConversations();
  assert.equal(counter, 2);
  assert.equal(requests[0].headers.authorization, 'Bearer bat_seq_1');
  assert.equal(requests[1].headers.authorization, 'Bearer bat_seq_2');
  assert.equal(requests[2].headers.authorization, 'Bearer bat_seq_2');

  const forced = await bold.ai.refreshAccessToken();
  assert.equal(forced, 'bat_seq_3');
  assert.equal(counter, 3);

  bold.ai.clearAccessToken();
  await bold.ai.listConversations();
  assert.equal(counter, 4);
  assert.equal(requests.at(-1).headers.authorization, 'Bearer bat_seq_4');
});

test('clearAccessToken discards an in-flight token fetch started before sign-out', async () => {
  let resolveFirst;
  let calls = 0;
  handler = (_req, res) => json(res, 200, {
    conversations: [],
    pagination: { limit: 20, offset: 0, has_more: false },
  });

  const bold = createClient({
    baseURL,
    getAccessToken: () => {
      calls += 1;
      if (calls === 1) {
        return new Promise(resolve => { resolveFirst = resolve; });
      }
      return 'bat_after_clear';
    },
  });

  const firstReq = bold.ai.listConversations();
  await new Promise(resolve => setImmediate(resolve));
  bold.ai.clearAccessToken();
  resolveFirst('bat_stale_before_clear');
  await firstReq;

  await bold.ai.listConversations();
  assert.equal(calls, 2);
  assert.equal(requests[0].headers.authorization, 'Bearer bat_stale_before_clear');
  assert.equal(requests[1].headers.authorization, 'Bearer bat_after_clear');
});

test('retries once on 401 during direct SSE streaming and parses scope, pointers, and locked_matches', async () => {
  let tokenCalls = 0;
  const sseEvents = [
    { type: 'scope', answered_from: 'focus', widened_from: null, reason: null, focus: { video_id: 'vid-1', title: 'Lesson 1' } },
    { type: 'text_delta', delta: 'Hello ' },
    { type: 'text_delta', delta: 'world.' },
    {
      type: 'pointers',
      pointers: [{
        video_id: 'vid-2',
        title: 'Deep Dive',
        collection_id: 'col-point',
        canonical_url: 'https://example.com/v/vid-2',
        moments: [{ timestamp: 30, timestamp_end: 55, timestamp_url: 'https://example.com/v/vid-2?t=30' }],
      }],
    },
    {
      type: 'locked_matches',
      locked_matches: [{
        offer: 'pro-membership',
        collection_ids: ['col-pro'],
        video_count: 3,
        titles: ['Pro Workshop 1', 'Pro Workshop 2'],
      }],
    },
    {
      type: 'message_complete',
      conversation_id: 'conv-sse-1',
      content: 'Hello world.',
      sources: [],
      usage: { input_tokens: 10, output_tokens: 5 },
      scope: { answered_from: 'focus', widened_from: null, reason: null, focus: { video_id: 'vid-1', title: 'Lesson 1' } },
      pointers: [{
        video_id: 'vid-2',
        title: 'Deep Dive',
        collection_id: 'col-point',
        canonical_url: 'https://example.com/v/vid-2',
        moments: [{ timestamp: 30, timestamp_end: 55, timestamp_url: 'https://example.com/v/vid-2?t=30' }],
      }],
      locked_matches: [{
        offer: 'pro-membership',
        collection_ids: ['col-pro'],
        video_count: 3,
        titles: ['Pro Workshop 1', 'Pro Workshop 2'],
      }],
    },
  ];

  handler = (req, res) => {
    if (req.headers.authorization === 'Bearer bat_expired') {
      return json(res, 401, { type: 'error', code: 'unauthorized', message: 'Token expired', retryable: false });
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const wire = Buffer.from(sseEvents.map(e => `data: ${JSON.stringify(e)}\r\n\r\n`).join(''));
    for (let i = 0; i < wire.length; i += 19) {
      res.write(wire.subarray(i, i + 19));
    }
    res.end();
  };

  const bold = createClient({
    baseURL,
    getAccessToken: () => {
      tokenCalls += 1;
      return tokenCalls === 1 ? 'bat_expired' : 'bat_fresh';
    },
  });

  const received = [];
  const stream = await bold.ai.chat({ prompt: 'How do I scale?', focus: { videoId: 'vid-1', currentTime: 42 } });
  for await (const event of stream) received.push(event);

  assert.equal(tokenCalls, 2);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].headers.authorization, 'Bearer bat_expired');
  assert.equal(requests[1].headers.authorization, 'Bearer bat_fresh');
  assert.deepEqual(
    received.map(e => e.type),
    ['scope', 'text_delta', 'text_delta', 'pointers', 'locked_matches', 'message_complete'],
  );
  assert.equal(received[3].pointers[0].videoId, 'vid-2');
  assert.equal(received[4].lockedMatches[0].offer, 'pro-membership');
  assert.equal(received[4].lockedMatches[0].videoCount, 3);
  assert.equal(received[5].pointers[0].collectionId, 'col-point');
  assert.equal(received[5].lockedMatches[0].collectionIds[0], 'col-pro');
});

test('retries at most once on persistent 401 and never retries non-401 errors', async () => {
  let tokenCalls = 0;
  handler = (_req, res) => json(res, 401, { type: 'error', code: 'unauthorized', message: 'Still unauthorized' });

  const bold = createClient({
    baseURL,
    getAccessToken: () => `bat_attempt_${++tokenCalls}`,
  });

  await assert.rejects(
    bold.ai.chat({ prompt: 'Test', stream: false }),
    err => err instanceof AIAPIError && err.status === 401 && err.code === 'unauthorized',
  );
  assert.equal(tokenCalls, 2);
  assert.equal(requests.length, 2);

  // Non-401 error (403) does not refresh or retry.
  requests.length = 0;
  handler = (_req, res) => json(res, 403, { type: 'error', code: 'feature_disabled', message: 'Disabled' });

  await assert.rejects(
    bold.ai.chat({ prompt: 'Test', stream: false }),
    err => err instanceof AIAPIError && err.status === 403 && err.code === 'feature_disabled',
  );
  assert.equal(tokenCalls, 2);
  assert.equal(requests.length, 1);
});

test('isAccessScopeChangedError detects 409 ai_access_scope_changed for smooth recovery', async () => {
  handler = (req, res) => {
    if (req.url === '/api/v1/ai/chat/conv-old') {
      return json(res, 409, {
        type: 'error',
        code: 'ai_access_scope_changed',
        message: 'Access grants changed; start a new conversation.',
        retryable: false,
      });
    }
    return json(res, 200, {
      conversation_id: 'conv-new',
      content: 'Fresh answer',
      sources: [],
      usage: null,
    });
  };

  const bold = createClient({ baseURL, getAccessToken: () => 'bat_upgraded' });
  let caught;
  try {
    await bold.ai.chat({ prompt: 'Follow up', conversationId: 'conv-old', stream: false });
  } catch (err) {
    caught = err;
  }

  assert.equal(isAccessScopeChangedError(caught), true);
  assert.equal(isAccessScopeChangedError(new Error('other')), false);
  assert.equal(isAccessScopeChangedError(new AIAPIError('POST', baseURL, new Response(null, { status: 409 }), undefined, { code: 'other_conflict' })), false);

  const fresh = await bold.ai.chat({ prompt: 'Follow up', stream: false });
  assert.equal(fresh.conversationId, 'conv-new');
});

test('deleteConversation, search, recommendations, and hybrid static-key client work with bat_ tokens', async () => {
  handler = (req, res) => {
    if (req.method === 'DELETE') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.url === '/api/v1/videos/latest') {
      return json(res, 200, { data: [] });
    }
    if (req.url === '/api/v1/ai/search') {
      return json(res, 200, { content: 'Search summary', sources: [], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } });
    }
    if (req.url === '/api/v1/ai/recommendations') {
      return json(res, 200, { recommendations: [], guidance: null, sources: [] });
    }
    return json(res, 200, {});
  };

  const hybrid = createClient('public-browser-key', {
    baseURL,
    getAccessToken: () => 'bat_hybrid',
  });

  await hybrid.videos.list();
  await hybrid.ai.deleteConversation('conv-del');
  const searchRes = await hybrid.ai.search({ prompt: 'pricing', stream: false });
  const recRes = await hybrid.ai.recommendations({ topics: ['pricing'], stream: false });

  assert.equal(searchRes.content, 'Search summary');
  assert.deepEqual(recRes.recommendations, []);
  assert.equal(requests[0].headers.authorization, 'public-browser-key');
  assert.equal(requests[1].method, 'DELETE');
  assert.equal(requests[1].url, '/api/v1/ai/chat/conv-del');
  assert.equal(requests[1].headers.authorization, 'Bearer bat_hybrid');
  assert.equal(requests[2].headers.authorization, 'Bearer bat_hybrid');
  assert.equal(requests[3].headers.authorization, 'Bearer bat_hybrid');

  // Server-key deleteConversation preserves viewer/access/focus query params
  requests.length = 0;
  const serverBold = createClient('server-key', { baseURL });
  await serverBold.ai.deleteConversation('conv-del', {
    viewer: 'viewer-1',
    access: { answer: ['col-1'] },
    focus: { videoId: 'vid-1' },
  });
  assert.equal(requests[0].method, 'DELETE');
  assert.equal(requests[0].headers.authorization, 'server-key');
  const parsedUrl = new URL(requests[0].url, 'http://localhost');
  assert.equal(parsedUrl.pathname, '/api/v1/ai/chat/conv-del');
  assert.equal(parsedUrl.searchParams.get('viewer'), 'viewer-1');
  assert.deepEqual(JSON.parse(parsedUrl.searchParams.get('access')), { answer: ['col-1'] });
  assert.deepEqual(JSON.parse(parsedUrl.searchParams.get('focus')), { video_id: 'vid-1' });
});

test('pre-aborted signal aborts without calling getAccessToken or sending a network request', async () => {
  let tokenCalls = 0;
  const bold = createClient({
    baseURL,
    getAccessToken: () => {
      tokenCalls += 1;
      return 'bat_never';
    },
  });

  const controller = new AbortController();
  controller.abort();

  await assert.rejects(
    bold.ai.chat({ prompt: 'Cancelled', signal: controller.signal }),
    err => err?.name === 'AbortError',
  );
  assert.equal(tokenCalls, 0);
  assert.equal(requests.length, 0);
});
