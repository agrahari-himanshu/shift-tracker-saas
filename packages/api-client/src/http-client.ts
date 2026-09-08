/**
 * Base HTTP client for API requests.
 * Handles authentication headers and request/response lifecycle.
 * Endpoint methods are generated from OpenAPI spec in Phase 1.
 */

export interface ApiClientConfig {
  baseUrl: string;
  getAuthToken?: () => string | null;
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

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl;
    this.getAuthToken = config.getAuthToken || (() => null);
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
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'GET',
      ...init,
      headers: { ...this.getHeaders(), ...init?.headers },
    });

    if (!response.ok) {
      throw await this.buildError(response);
    }

    return response.json();
  }

  /**
   * Perform POST request.
   * @param path - Relative URL path
   * @param body - Request body object (will be JSON stringified)
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async post<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      ...init,
      headers: { ...this.getHeaders(), ...init?.headers },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      throw await this.buildError(response);
    }

    return response.json();
  }

  /**
   * Perform PATCH request.
   * @param path - Relative URL path
   * @param body - Request body object (will be JSON stringified)
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async patch<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'PATCH',
      ...init,
      headers: { ...this.getHeaders(), ...init?.headers },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      throw await this.buildError(response);
    }

    return response.json();
  }

  /**
   * Perform PUT request.
   * @param path - Relative URL path
   * @param body - Request body object (will be JSON stringified)
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async put<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'PUT',
      ...init,
      headers: { ...this.getHeaders(), ...init?.headers },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      throw await this.buildError(response);
    }

    return response.json();
  }

  /**
   * Perform DELETE request.
   * @param path - Relative URL path
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async delete<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'DELETE',
      ...init,
      headers: { ...this.getHeaders(), ...init?.headers },
    });

    if (!response.ok) {
      throw await this.buildError(response);
    }

    return response.json();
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
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status}: ${response.statusText}`, response.status);
    }

    return response.blob();
  }
}
