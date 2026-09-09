/**
 * Base HTTP client for API requests.
 * Handles authentication headers and request/response lifecycle.
 * Endpoint methods are generated from OpenAPI spec in Phase 1.
 */

export interface ApiClientConfig {
  baseUrl: string;
  getAuthToken?: () => string | null;
  /**
   * Called once on a 401 response, before the caller sees an ApiError.
   * Resolve `true` to retry the original request (with a freshly read auth
   * token) once; resolve `false` (or omit this config) to let the 401
   * propagate as normal. Lets a consuming app wire silent access-token
   * refresh (e.g. via an httpOnly refresh cookie) without this shared
   * client knowing anything about that app's auth flow.
   */
  onUnauthorized?: () => Promise<boolean>;
}

/**
 * Thrown for any non-2xx response. Carries the HTTP `status` and the backend's
 * `errorCode` (the discriminator Nest's domain exceptions attach — e.g.
 * `ENROLLMENT_CODE_EXPIRED` vs. `ENROLLMENT_CODE_ALREADY_CONSUMED`, both 4xx —
 * so a caller can branch on the *reason*, not just the message string. Still a
 * plain `Error` subclass, so existing `catch (err) { err.message }` call sites
 * keep working unchanged.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly errorCode?: string;

  constructor(message: string, status: number, errorCode?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

export class ApiClient {
  private baseUrl: string;
  private getAuthToken: () => string | null;
  private onUnauthorized?: () => Promise<boolean>;
  // Dedupes concurrent 401s onto a single in-flight refresh: if three requests
  // 401 at once, all three await the same `onUnauthorized()` call and either
  // all retry or all fail together, rather than racing separate refreshes.
  private unauthorizedRetryPromise: Promise<boolean> | null = null;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl;
    this.getAuthToken = config.getAuthToken || (() => null);
    this.onUnauthorized = config.onUnauthorized;
  }

  /**
   * Shared fetch + 401-retry-once path for the JSON verb methods below.
   * `downloadBlob` doesn't go through this — a mid-download token refresh
   * isn't worth the complexity for the CSV-export use case it serves.
   */
  private async request<T>(method: string, path: string, body?: unknown, init?: RequestInit, isRetry = false): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      credentials: 'include',
      ...init,
      headers: { ...this.getHeaders(), ...init?.headers },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      if (response.status === 401 && this.onUnauthorized && !isRetry) {
        if (!this.unauthorizedRetryPromise) {
          this.unauthorizedRetryPromise = this.onUnauthorized().finally(() => {
            this.unauthorizedRetryPromise = null;
          });
        }
        const shouldRetry = await this.unauthorizedRetryPromise;
        if (shouldRetry) {
          return this.request<T>(method, path, body, init, true);
        }
      }
      throw await this.buildError(response);
    }

    return response.json();
  }

  /**
   * Inject authorization header into fetch request.
   * Called by all endpoint methods; auth token is sourced from injected getter.
   */
  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    const token = this.getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  /**
   * Build an `ApiError` from a non-ok response, extracting the backend's
   * `message`/`errorCode` when the body is JSON (Nest's default exception
   * filter serializes `HttpException`'s response object as-is — see
   * `packages/exceptions`), falling back to a generic status-text message.
   */
  private async buildError(response: Response): Promise<ApiError> {
    try {
      const body = await response.json();
      return new ApiError(
        body?.message || `HTTP ${response.status}: ${response.statusText}`,
        response.status,
        body?.errorCode,
      );
    } catch {
      return new ApiError(`HTTP ${response.status}: ${response.statusText}`, response.status);
    }
  }

  /**
   * Perform GET request.
   * @param path - Relative URL path
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async get<T>(path: string, init?: RequestInit): Promise<T> {
    return this.request<T>('GET', path, undefined, init);
  }

  /**
   * Perform POST request.
   * @param path - Relative URL path
   * @param body - Request body object (will be JSON stringified)
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async post<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
    return this.request<T>('POST', path, body, init);
  }

  /**
   * Perform PATCH request.
   * @param path - Relative URL path
   * @param body - Request body object (will be JSON stringified)
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async patch<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
    return this.request<T>('PATCH', path, body, init);
  }

  /**
   * Perform PUT request.
   * @param path - Relative URL path
   * @param body - Request body object (will be JSON stringified)
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async put<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
    return this.request<T>('PUT', path, body, init);
  }

  /**
   * Perform DELETE request.
   * @param path - Relative URL path
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async delete<T>(path: string, init?: RequestInit): Promise<T> {
    return this.request<T>('DELETE', path, undefined, init);
  }

  /**
   * Download a file and save as blob.
   * Used for CSV exports and other file downloads.
   * @param path - Relative URL path
   * @returns Blob response
   */
  async downloadBlob(path: string): Promise<Blob> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'GET',
      credentials: 'include',
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status}: ${response.statusText}`, response.status);
    }

    return response.blob();
  }
}
