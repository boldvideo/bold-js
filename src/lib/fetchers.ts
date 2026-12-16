import { Video, Playlist, Settings, ListVideosOptions } from "./types";
import { AxiosInstance } from "axios";
import { camelizeKeys } from "../util/camelize";

type Response<T> = {
  data: T;
};

type ApiClient = AxiosInstance;

function toQuery(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

async function get<TResponse>(
  client: ApiClient,
  url: string
): Promise<TResponse> {
  const res = await client.get(url);
  if (res.status !== 200) {
    throw new Error(`Unexpected response status: ${res.status}`);
  }
  return camelizeKeys(res.data) as TResponse;
}

export function fetchSettings(client: ApiClient) {
  return async (videoLimit = 12) => {
    return get<Response<Settings>>(
      client,
      `settings?limit=${videoLimit}`
    );
  };
}

export function fetchVideos(client: ApiClient) {
  return async (arg: number | ListVideosOptions = 12) => {
    if (typeof arg === "number") {
      return get<Response<Video[]>>(
        client,
        `videos/latest${toQuery({ limit: arg })}`
      );
    }

    const opts = arg as ListVideosOptions;
    const hasPage = "page" in opts && opts.page !== undefined;

    if (hasPage && ("limit" in opts || "viewerId" in opts)) {
      throw new Error(
        "videos.list(): cannot use `page` with `limit` or `viewerId` (these belong to different endpoints)"
      );
    }

    if (hasPage) {
      const { page, tag, collectionId } = opts as { page?: number; tag?: string; collectionId?: string };
      return get<Response<Video[]>>(
        client,
        `videos${toQuery({
          page,
          tag,
          collection_id: collectionId,
        })}`
      );
    }

    const { limit, tag, collectionId, viewerId } = opts as {
      limit?: number;
      tag?: string;
      collectionId?: string;
      viewerId?: string;
    };
    return get<Response<Video[]>>(
      client,
      `videos/latest${toQuery({
        limit: limit ?? 12,
        tag,
        collection_id: collectionId,
        viewer_id: viewerId,
      })}`
    );
  };
}

export function searchVideos(client: ApiClient) {
  return async (term: string) => {
    return get<Response<Video[]>>(client, `videos?query=${term}`);
  };
}

/**
 * Fetches a single video by ID or slug.
 * @param id - The video ID (UUID) or slug
 * @returns The video data
 */
export function fetchVideo(client: ApiClient) {
  return async (id: string) => {
    return get<Response<Video>>(client, `videos/${id}`);
  };
}

export function fetchPlaylists(client: ApiClient) {
  return async () => {
    return get<Response<Playlist[]>>(client, "playlists");
  };
}

export function fetchPlaylist(client: ApiClient) {
  return async (id: string) => {
    return get<Response<Playlist>>(client, `playlists/${id}`);
  };
}
