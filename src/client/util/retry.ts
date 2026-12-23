import { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';

export type RetryOptions = {
  retries: number;
  retryDelay: (retryCount: number) => number;
  retryCondition?: (error: AxiosError) => boolean;
};

type RetryableConfig = InternalAxiosRequestConfig & { __retryCount?: number };

/** Ends early when the request is aborted: a timer that is still pending keeps the process alive. */
const sleep = (ms: number, signal: InternalAxiosRequestConfig['signal']) =>
  new Promise<void>((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener?.('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener?.('abort', done);
  });

/**
 * Minimal retry support for an axios instance: failed requests are re-sent up to
 * `retries` times, waiting `retryDelay(attempt)` ms (attempt starts at 1) between tries.
 */
export function applyRetry(client: AxiosInstance, options: RetryOptions): void {
  client.interceptors.response.use(undefined, async (error: AxiosError) => {
    const config = error.config as RetryableConfig | undefined;
    if (!config) {
      throw error;
    }

    const shouldRetry = () => (options.retryCondition ? options.retryCondition(error) : true);
    const retryCount = (config.__retryCount ?? 0) + 1;
    if (retryCount > options.retries || !shouldRetry()) {
      throw error;
    }

    config.__retryCount = retryCount;
    await sleep(options.retryDelay(retryCount), config.signal);
    // conditions may have changed while backing off (e.g. reporting was disabled meanwhile)
    if (!shouldRetry()) {
      throw error;
    }
    return client.request(config); // an aborted request is cancelled here, without being sent
  });
}
