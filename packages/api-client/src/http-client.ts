/**
 * Base HTTP client for API requests.
 * Handles authentication headers and request/response lifecycle.
 * Endpoint methods are generated from OpenAPI spec in Phase 1.
 */

export interface ApiClientConfig {
  baseUrl: string;
  getAuthToken?: () => string | null;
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
   * Extract error message from error response body.
   */
  private async extractErrorMessage(response: Response): Promise<string> {
    try {
      const body = await response.json();
      return body.message || `HTTP ${response.status}: ${response.statusText}`;
    } catch {
      return `HTTP ${response.status}: ${response.statusText}`;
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
      const message = await this.extractErrorMessage(response);
      throw new Error(message);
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
      const message = await this.extractErrorMessage(response);
      throw new Error(message);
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
      const message = await this.extractErrorMessage(response);
      throw new Error(message);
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
      const message = await this.extractErrorMessage(response);
      throw new Error(message);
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
      const message = await this.extractErrorMessage(response);
      throw new Error(message);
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
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.blob();
  }
}
