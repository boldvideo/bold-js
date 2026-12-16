import type { RequestOptions } from './types';

// Only forward transport controls. In particular a method's options must never
// override the configured API origin, credentials or response validation.
export function requestOptions({ timeout, maxRedirects, signal }: RequestOptions = {}) {
  return {
    ...(timeout !== undefined && { timeout }),
    ...(maxRedirects !== undefined && { maxRedirects }),
    ...(signal !== undefined && { signal }),
  };
}
