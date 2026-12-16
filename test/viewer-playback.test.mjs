import assert from 'node:assert/strict';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { recordings } from './fixtures/recordings.mjs';

const dist = process.env.SDK_TEST_DIST;
const { createClient, streamUrl, ViewerAPIError } = dist
  ? await import(pathToFileURL(join(dist, 'index.js')).href)
  : await import('../dist/index.js');

const viewerError = status => error => error instanceof ViewerAPIError && error.status === status;
const videoError = status => error => error.response?.status === status;

test('two Google subjects can open two recordings and resume independently', async t => {
  const { baseURL, people, requests } = await recordings(t);
  const device = () => createClient('fixture-server', { baseURL, timeout: 5000, maxRedirects: 0 });
  const first = device();
  const second = device();
  const a = {
    externalId: 'google:one', name: 'A', email: 'one@example.test', traits: { plan_name: 'trial' },
    firstName: 'First', lastName: 'Last', displayName: 'Member', avatarUrl: 'https://example.test/a',
    notifyEmail: false, notifyPush: true,
  };
  const b = { externalId: 'google:two', name: 'B', email: 'two@example.test' };
  const [one, again, two] = await Promise.all([
    first.viewers.findOrCreate(a), second.viewers.findOrCreate(a), first.viewers.findOrCreate(b),
  ]);
  assert.equal(people.size, 2);
  assert.equal(one.data.id, again.data.id);
  assert.notEqual(one.data.id, two.data.id);
  assert.deepEqual(one.data.traits, a.traits);
  const stored = people.get(a.externalId);
  assert.deepEqual(stored, {
    id: one.data.id, name: a.name, email: a.email, external_id: a.externalId, traits: a.traits,
    first_name: 'First', last_name: 'Last', display_name: 'Member', avatar_url: a.avatarUrl,
    notify_email: false, notify_push: true,
  });
  stored.name = 'Edited';
  assert.equal((await second.viewers.findOrCreate(a)).data.name, 'Edited');
  assert.equal(requests.some(r => r.method === 'PATCH'), false);
  const page = await first.viewers.list({ page: 2, pageSize: 1 });
  assert.equal(page.data.length, 1);
  assert.deepEqual(page.meta, { page: 2, pageSize: 1, totalPages: 2, totalEntries: 2 });

  // The host records authorized opens separately from identity and playhead.
  const opens = [];
  async function open(client, viewerId, url) {
    const id = new URL(url).pathname.split('/').pop();
    const { data } = await client.videos.get(id);
    assert.equal(data.internalId, id);
    assert.equal(data.playbackPolicy, 'signed');
    assert.ok(new URL(streamUrl(data)).searchParams.has('token'));
    opens.unshift({ viewerId, videoId: id });
    return id;
  }
  const link = 'https://example.test/watch/one';
  const video = await open(first, one.data.id, link);
  const other = await open(first, two.data.id, 'https://example.test/watch/two');
  const vtt = await first.videos.getTranscriptVtt(video);
  assert.equal(vtt.status, 'ready');
  assert.equal(vtt.data, 'WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nA_timed cue.\n');
  const save = (user, id, currentTime) => first.viewers.saveProgress(user.id, id, { currentTime, duration: 60 });
  assert.equal((await save(one.data, video, 12)).rateLimited, false);
  const skipped = await save(one.data, video, 42);
  assert.equal(skipped.rateLimited, true);
  assert.equal(skipped.data.currentTime, 12);
  assert.equal((await save(two.data, other, 60)).data.completed, false);
  await open(second, again.data.id, link);
  assert.deepEqual(opens.find(o => o.videoId === video), { viewerId: one.data.id, videoId: video });
  const resume = await second.viewers.getProgress(again.data.id, video);
  assert.equal(resume.data.currentTime, 12);
  assert.equal(resume.data.viewerId, one.data.id);
  await assert.rejects(second.viewers.getProgress(two.data.id, video), viewerError(404));
  await assert.rejects(second.viewers.getProgress(one.data.id, other), viewerError(404));

  const done = await second.viewers.completeProgress(one.data.id, video);
  assert.equal(done.data.completed, true);
  assert.equal(done.data.currentTime, 60);
  assert.ok(done.data.completedAt);
  assert.equal(await first.viewers.resetProgress(one.data.id, video), undefined);
  await assert.rejects(first.viewers.getProgress(one.data.id, video), viewerError(404));
  await assert.rejects(first.viewers.completeProgress(one.data.id, video), viewerError(404));
  await assert.rejects(first.viewers.resetProgress(one.data.id, video), viewerError(404));
  assert.equal((await second.viewers.getProgress(two.data.id, other)).data.currentTime, 60);
});

test('provisioning retries a lost insert once, never links by email or accepts a mismatched identity', async t => {
  const { baseURL, requests, people } = await recordings(t);
  const { viewers } = createClient('fixture-server', { baseURL });
  const profile = { name: 'Name', email: 'one@example.test', externalId: 'race' };
  const winner = await viewers.findOrCreate(profile);
  assert.equal(winner.data.id, people.get('race').id);
  assert.deepEqual(requests.map(r => r.method), ['GET', 'POST', 'GET']);
  await assert.rejects(viewers.findOrCreate({ ...profile, externalId: 'different' }), viewerError(422));
  assert.equal(people.size, 1);
  assert.equal(requests.some(r => r.query.has('email')), false);
  await assert.rejects(viewers.findOrCreate({ ...profile, externalId: 'mismatch' }), /mismatch/);
  await assert.rejects(viewers.findOrCreate({ ...profile, externalId: 'offline' }), viewerError(503));
  await assert.rejects(viewers.findOrCreate({ ...profile, externalId: ' ' }), /external ID is required/);
  assert.equal(requests.length, 8);
});

test('provisioning binds the profile to the subject before the lookup starts', async t => {
  const { baseURL, people } = await recordings(t);
  const { viewers } = createClient('fixture-server', { baseURL });
  const profile = {
    name: 'First', externalId: 'original', notifyPush: false, traits: { course: { level: 1 } },
  };
  const pending = viewers.findOrCreate(profile);
  Object.assign(profile, { name: 'Second', externalId: 'different', notifyPush: true });
  profile.traits.course.level = 2;
  const { data } = await pending;
  assert.equal(people.has('different'), false);
  assert.equal(data.externalId, 'original');
  assert.equal(data.name, 'First');
  assert.equal(data.notifyPush, false);
  assert.equal(data.traits.course.level, 1);
});

test('only the explicit pending code means wait for captions', async t => {
  const { baseURL } = await recordings(t);
  const { videos } = createClient('fixture-server', { baseURL });
  assert.deepEqual(await videos.getTranscriptVtt('pending'), { status: 'pending', data: null });
  await assert.rejects(videos.getTranscriptVtt('invalid'), /WebVTT/);
  await assert.rejects(videos.getTranscriptVtt('unavailable'), videoError(502));
  const denied = createClient('fixture-public', { baseURL });
  await assert.rejects(denied.videos.get('one'), videoError(404));
  await assert.rejects(denied.videos.getTranscriptVtt('one'), videoError(404));
});

test('authenticated calls respect transport defaults and per-request cancellation and overrides', async t => {
  const { baseURL, requests } = await recordings(t);
  const { videos, viewers } = createClient('fixture-server', { baseURL, maxRedirects: 0, timeout: 1000 });
  await assert.rejects(videos.get('redirect'), videoError(302));
  await assert.rejects(viewers.get('redirect'), viewerError(302));
  assert.equal(requests.some(r => r.path === 'followed'), false);
  const timeout = error => ['ECONNABORTED', 'ETIMEDOUT'].includes(error.code);
  await assert.rejects(videos.get('slow', { timeout: 50 }), timeout);
  await assert.rejects(viewers.get('slow', { timeout: 50 }), error => timeout(error.originalError));
  const signal = AbortSignal.abort();
  const canceled = error => error.code === 'ERR_CANCELED';
  await assert.rejects(videos.getTranscriptVtt('one', { signal }), canceled);
  const profile = { externalId: 'new', name: 'New' };
  await assert.rejects(viewers.findOrCreate(profile, { signal }), error => canceled(error.originalError));
  const controller = new AbortController();
  const scoped = createClient('fixture-server', { baseURL, signal: controller.signal });
  const pending = scoped.viewers.get('slow');
  controller.abort();
  await assert.rejects(pending, error => canceled(error.originalError));
  assert.equal(requests.some(r => r.path === 'viewers/lookup'), false);
  assert.equal((await videos.get('one')).data.internalId, 'one');
});
