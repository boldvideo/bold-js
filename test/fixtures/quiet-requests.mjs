import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const [entry, mode] = process.argv.slice(2);
const { createClient, ViewerAPIError } = entry.endsWith('.cjs')
  ? createRequire(import.meta.url)(entry)
  : await import(pathToFileURL(entry).href);

let requests = 0;
const server = createServer((req, res) => {
  requests++;
  assert.equal(req.headers.authorization, 'marker-authorization');
  assert.equal(req.headers.cookie, 'marker-cookie');
  res.writeHead(404, { 'Content-Type': 'application/json', 'Set-Cookie': 'marker-session' });
  res.end(JSON.stringify({ error: 'marker-body', stream_url: 'https://example.test/?token=marker-token' }));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
try {
  const client = createClient('marker-authorization', {
    baseURL: 'http://127.0.0.1:' + server.address().port + '/api/v1/',
    headers: { Cookie: 'marker-cookie', 'X-Viewer-ID': 'marker-viewer' },
    debug: mode === 'debug',
  });
  const calls = [
    () => client.videos.get('marker-video'),
    () => client.videos.list({ viewerId: 'marker-viewer' }),
    () => client.videos.search('marker-search'),
    () => client.settings(),
    () => client.playlists.list(),
    () => client.playlists.get('marker-playlist'),
  ];
  for (const call of calls) {
    await assert.rejects(call, error => error.isAxiosError && error.response.status === 404);
  }
  await assert.rejects(client.viewers.lookup({ externalId: 'marker-viewer' }),
    error => error instanceof ViewerAPIError && error.status === 404);
  assert.equal(requests, calls.length + 1);
} finally {
  server.close();
}
