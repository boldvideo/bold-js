import { createServer } from 'node:http';

export async function recordings(t) {
  const people = new Map();
  const positions = new Map();
  const requests = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname.slice('/api/v1/'.length);
    const query = url.searchParams;
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const input = raw ? JSON.parse(raw) : {};
    requests.push({ path, query, method: req.method, input });
    function json(status, body = {}) {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    }
    if (path.endsWith('/slow')) return;
    if (path.endsWith('/redirect')) {
      res.writeHead(302, { Location: '/api/v1/followed' });
      return res.end();
    }
    if (req.headers.authorization !== 'fixture-server') return json(404);

    if (path.startsWith('videos/')) {
      const [, id, resource] = path.split('/');
      if (resource === 'transcript' && query.get('format') === 'vtt') {
        if (id === 'pending') return json(404, { code: 'transcript_not_ready' });
        if (id === 'unavailable') return json(502, { code: 'transcript_unavailable' });
        if (id === 'invalid') return json(200, {});
        res.writeHead(200, { 'Content-Type': 'text/vtt' });
        return res.end('WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nA_timed cue.\n');
      }
      return json(200, { data: {
        internal_id: id, playback_id: 'sample', playback_policy: 'signed', playback_token: 'fixture-token',
      } });
    }
    if (path === 'viewers/lookup') {
      const id = query.get('external_id');
      if (id === 'offline') return json(503);
      if (id === 'mismatch') return json(200, { data: { id: 'other', external_id: 'other' } });
      return people.has(id) ? json(200, { data: people.get(id) }) : json(404);
    }
    if (path === 'viewers' && req.method === 'POST') {
      const profile = input.viewer;
      if (people.has(profile.external_id) || [...people.values()].some(p => p.email && p.email === profile.email)) {
        return json(422, { error: 'Validation failed' });
      }
      const data = { ...profile, id: 'user-' + (people.size + 1) };
      people.set(profile.external_id, data);
      // Simulate another request committing between lookup and create.
      if (profile.external_id === 'race') return json(422);
      return json(201, { data });
    }
    if (path === 'viewers' && req.method === 'GET') {
      const page = Number(query.get('page') || 1);
      const size = Number(query.get('page_size') || 20);
      return json(200, {
        data: [...people.values()].slice((page - 1) * size, page * size),
        meta: { page, page_size: size, total_pages: Math.ceil(people.size / size), total_entries: people.size },
      });
    }
    const match = path.match(/^viewers\/([^/]+)\/progress\/([^/]+)(\/complete)?$/);
    if (!match) return json(404);
    const [, viewer_id, video_id, complete] = match;
    const key = viewer_id + '/' + video_id;
    const stored = positions.get(key);
    if (req.method === 'POST' && !complete) {
      // Simulate a throttled update after the initial save.
      if (stored) {
        res.setHeader('X-Rate-Limited', 'true');
        return json(200, { data: stored });
      }
      const data = { viewer_id, video_id, ...input.progress, completed: false };
      positions.set(key, data);
      return json(201, { data });
    }
    if (!stored) return json(404);
    if (req.method === 'POST' && complete) {
      Object.assign(stored, { completed: true, current_time: stored.duration, completed_at: '2026-01-01T00:00:00Z' });
    } else if (req.method === 'DELETE' && !complete) {
      positions.delete(key);
      res.writeHead(204);
      return res.end();
    } else if (req.method !== 'GET' || complete) return json(404);
    return json(200, { data: stored });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  return { baseURL: 'http://127.0.0.1:' + server.address().port + '/api/v1/', people, requests };
}
