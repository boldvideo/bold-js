import type { Video, Playlist, Settings, ListVideosOptions, RequestOptions, TranscriptVttResult } from "./types";
import { AxiosError, type AxiosInstance } from "axios";
import { requestOptions } from "./request-options";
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
  url: string,
  request?: RequestOptions
): Promise<TResponse> {
  const res = await client.get(url, requestOptions(request));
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
  return async (arg: number | ListVideosOptions = 12, request?: RequestOptions) => {
    if (typeof arg === "number") {
      return get<Response<Video[]>>(
        client,
        `videos/latest${toQuery({ limit: arg })}`,
        request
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
        })}`,
        request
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
      })}`,
      request
    );
  };
}

export function searchVideos(client: ApiClient) {
  return async (term: string, request?: RequestOptions) => {
    return get<Response<Video[]>>(client, `videos${toQuery({ query: term })}`, request);
  };
}

/**
 * Fetches a single video by ID or slug.
 * @param id - The video ID (UUID) or slug
 * @returns The video data
 */
export function fetchVideo(client: ApiClient) {
  return async (id: string, request?: RequestOptions) => {
    return get<Response<Video>>(client, `videos/${encodeURIComponent(id)}`, request);
  };
}

export function fetchTranscriptVtt(client: ApiClient) {
  return async (id: string, request?: RequestOptions): Promise<TranscriptVttResult> => {
    if (!id) throw new Error("Video ID is required");
    try {
      // Default decoding keeps WebVTT intact and parses the API's JSON error responses.
      const { data, status } = await client.get<string>(
        `videos/${encodeURIComponent(id)}/transcript?format=vtt`,
        requestOptions(request)
      );
      if (status !== 200 || typeof data !== "string" || !/^\uFEFF?WEBVTT(?:[ \t\r\n]|$)/.test(data)) {
        throw new Error("Expected a WebVTT transcript");
      }
      return { status: "ready", data };
    } catch (error) {
      if (error instanceof AxiosError && error.response?.status === 404 &&
          error.response.data?.code === "transcript_not_ready") {
        return { status: "pending", data: null };
      }
      throw error;
    }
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
