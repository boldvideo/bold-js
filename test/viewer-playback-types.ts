import {
  createClient,
  type FindOrCreateViewerData,
  type RequestOptions,
  type SaveProgressResult,
  type TranscriptVttResult,
  type Viewer,
  type ViewerListMeta,
  type ViewerProgress,
} from '../src/index';

const options: RequestOptions = { timeout: 8000, maxRedirects: 0, signal: new AbortController().signal };
const bold = createClient('fixture', options);
const profile: FindOrCreateViewerData = {
  externalId: 'subject', name: 'Viewer', displayName: 'Member', firstName: 'First',
  lastName: 'Last', avatarUrl: 'https://example.test/avatar', notifyPush: false, notifyEmail: false,
};
const viewer: Promise<{ data: Viewer }> = bold.viewers.findOrCreate(profile, options);
const list: Promise<{ data: Viewer[]; meta: ViewerListMeta }> = bold.viewers.list({ page: 2, pageSize: 1 });
const save: Promise<SaveProgressResult> = bold.viewers.saveProgress('viewer', 'video', { currentTime: 3, duration: 8 });
const done: Promise<{ data: ViewerProgress }> = bold.viewers.completeProgress('viewer', 'video', options);
const reset: Promise<void> = bold.viewers.resetProgress('viewer', 'video');
const captions: Promise<TranscriptVttResult> = bold.videos.getTranscriptVtt('video', options);
void captions.then(result => {
  if (result.status === 'ready') result.data.startsWith('WEBVTT');
  // @ts-expect-error Pending captions have no text.
  if (result.status === 'pending') result.data.startsWith('WEBVTT');
});
// @ts-expect-error Email is never an identity for provisioning.
void bold.viewers.findOrCreate({ name: 'Viewer', email: 'member@example.test' });
// @ts-expect-error Caller cannot override the configured API origin per request.
void bold.videos.get('video', { baseURL: 'https://example.test/' });
