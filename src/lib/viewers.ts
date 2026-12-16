import { AxiosInstance, AxiosError } from "axios";
import { requestOptions } from "./request-options";
import { camelizeKeys } from "../util/camelize";
import type {
  Viewer,
  RequestOptions,
  ListViewersOptions,
  ViewerListMeta,
  FindOrCreateViewerData,
  SaveProgressResult,
  ViewerProgress,
  ListProgressOptions,
  CreateViewerData,
  UpdateViewerData,
  SaveProgressData,
  ProgressListMeta,
} from "./types";

type ApiClient = AxiosInstance;

type ViewerResponse = { data: Viewer };
type ProgressResponse = { data: ViewerProgress };

export class ViewerAPIError extends Error {
  readonly status?: number;
  readonly originalError?: Error;

  constructor(method: string, url: string, error: unknown) {
    if (error instanceof AxiosError) {
      const status = error.response?.status;
      const message = error.response?.data?.error || error.message;
      super(`${method} ${url} failed (${status}): ${message}`);
      this.status = status;
      this.originalError = error;
    } else if (error instanceof Error) {
      super(`${method} ${url} failed: ${error.message}`);
      this.originalError = error;
    } else {
      super(`${method} ${url} failed: ${String(error)}`);
    }
    this.name = 'ViewerAPIError';
  }
}

async function send<T>(
  client: ApiClient,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  request?: RequestOptions,
  data?: Record<string, unknown>
) {
  try {
    const res = await client.request<T>({ method, url, data, ...requestOptions(request) });
    return { body: camelizeKeys(res.data, { preserveKeys: ['traits'] }), headers: res.headers };
  } catch (error) {
    throw new ViewerAPIError(method, url, error);
  }
}

function viewerPath(id: string) {
  if (!id) throw new Error('Viewer ID is required');
  return `viewers/${encodeURIComponent(id)}`;
}

export function fetchViewers(client: ApiClient) {
  return async (options?: ListViewersOptions, request?: RequestOptions) => {
    const params = new URLSearchParams();
    if (options?.page !== undefined) params.set('page', String(options.page));
    if (options?.pageSize !== undefined) params.set('page_size', String(options.pageSize));
    const query = params.toString();
    const url = query ? `viewers?${query}` : 'viewers';
    const { body } = await send<{ data: Viewer[]; meta: ViewerListMeta }>(client, 'GET', url, request);
    return body;
  };
}

export function fetchViewer(client: ApiClient) {
  return async (id: string, request?: RequestOptions) => {
    const { body } = await send<ViewerResponse>(client, 'GET', viewerPath(id), request);
    return body;
  };
}

export type ViewerLookupParams =
  | { externalId: string; email?: never }
  | { email: string; externalId?: never };

export function lookupViewer(client: ApiClient) {
  return async (params: ViewerLookupParams, request?: RequestOptions) => {
    const qs = new URLSearchParams();
    if ('externalId' in params && params.externalId) {
      qs.set('external_id', params.externalId);
    }
    if ('email' in params && params.email) {
      qs.set('email', params.email);
    }
    if (!qs.toString()) {
      throw new Error('Either externalId or email is required');
    }
    const { body } = await send<ViewerResponse>(client, 'GET', `viewers/lookup?${qs}`, request);
    return body;
  };
}

export function createViewer(client: ApiClient) {
  return async (data: CreateViewerData, request?: RequestOptions) => {
    if (!data.name) throw new Error('Viewer name is required');
    const { body } = await send<ViewerResponse>(client, 'POST', 'viewers', request, {
      viewer: {
        name: data.name,
        email: data.email,
        external_id: data.externalId,
        traits: data.traits,
        display_name: data.displayName,
        first_name: data.firstName,
        last_name: data.lastName,
        avatar_url: data.avatarUrl,
        notify_email: data.notifyEmail,
        notify_push: data.notifyPush,
      },
    });
    return body;
  };
}

export function findOrCreateViewer(client: ApiClient) {
  const lookup = lookupViewer(client);
  const create = createViewer(client);

  return async (data: FindOrCreateViewerData, options?: RequestOptions) => {
    // The caller can reuse a sign-in object while lookup is in flight.
    const profile = { ...data };
    if (profile.traits) profile.traits = structuredClone(profile.traits);
    const request = requestOptions(options);
    const { externalId } = profile;
    if (typeof externalId !== 'string' || !externalId.trim()) {
      throw new Error('Viewer external ID is required');
    }

    function verified(result: ViewerResponse) {
      if (!result.data?.id || result.data.externalId !== externalId) {
        throw new Error('Viewer external ID mismatch');
      }
      return result;
    }

    try {
      return verified(await lookup({ externalId }, request));
    } catch (error) {
      if (!(error instanceof ViewerAPIError && error.status === 404)) throw error;
    }

    try {
      return verified(await create(profile, request));
    } catch (error) {
      if (!(error instanceof ViewerAPIError && error.status === 422)) throw error;
      // Another sign-in may have won the unique constraint. An email collision
      // alone is never proof of identity. Preserve the validation error on a miss.
      try {
        return verified(await lookup({ externalId }, request));
      } catch (retryError) {
        if (retryError instanceof ViewerAPIError && retryError.status === 404) throw error;
        throw retryError;
      }
    }
  };
}

export function updateViewer(client: ApiClient) {
  return async (id: string, data: UpdateViewerData, request?: RequestOptions) => {
    const { body } = await send<ViewerResponse>(client, 'PATCH', viewerPath(id), request, {
      viewer: { name: data.name, email: data.email, external_id: data.externalId, traits: data.traits },
    });
    return body;
  };
}

function progressPath(viewerId: string, videoId: string) {
  const path = viewerPath(viewerId);
  if (!videoId) throw new Error('Video ID is required');
  return `${path}/progress/${encodeURIComponent(videoId)}`;
}

export function fetchViewerProgress(client: ApiClient) {
  return async (viewerId: string, options?: ListProgressOptions, request?: RequestOptions) => {
    const path = `${viewerPath(viewerId)}/progress`;
    const params = new URLSearchParams();
    if (options?.completed !== undefined) params.set('completed', String(options.completed));
    if (options?.collectionId) params.set('collection_id', options.collectionId);
    const query = params.toString();
    const url = query ? `${path}?${query}` : path;
    const { body } = await send<{ data: ViewerProgress[]; meta: ProgressListMeta }>(client, 'GET', url, request);
    return body;
  };
}

export function fetchProgress(client: ApiClient) {
  return async (viewerId: string, videoId: string, request?: RequestOptions) => {
    const { body } = await send<ProgressResponse>(client, 'GET', progressPath(viewerId, videoId), request);
    return body;
  };
}

export function saveProgress(client: ApiClient) {
  return async (
    viewerId: string, videoId: string, data: SaveProgressData, request?: RequestOptions
  ): Promise<SaveProgressResult> => {
    const path = progressPath(viewerId, videoId);
    if (!Number.isFinite(data.currentTime) || data.currentTime < 0) {
      throw new Error('currentTime must be a non-negative number');
    }
    if (!Number.isFinite(data.duration) || data.duration <= 0) {
      throw new Error('duration must be a positive number');
    }
    const { body, headers } = await send<ProgressResponse>(client, 'POST', path, request, {
      progress: { current_time: data.currentTime, duration: data.duration },
    });
    return { ...body, rateLimited: headers['x-rate-limited'] === 'true' };
  };
}

export function completeProgress(client: ApiClient) {
  return async (viewerId: string, videoId: string, request?: RequestOptions) => {
    const path = `${progressPath(viewerId, videoId)}/complete`;
    const { body } = await send<ProgressResponse>(client, 'POST', path, request);
    return body;
  };
}

export function resetProgress(client: ApiClient) {
  return async (viewerId: string, videoId: string, request?: RequestOptions): Promise<void> => {
    await send<void>(client, 'DELETE', progressPath(viewerId, videoId), request);
  };
}
