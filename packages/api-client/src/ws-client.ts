/**
 * WebSocket client wrapper for real-time events.
 * Uses Socket.io-client for connection management.
 * Event subscriptions and handlers are added per-context in Phase 1.
 */

import { io, Socket } from 'socket.io-client';

export interface WsClientConfig {
  url: string;
  getAuthToken?: () => string | null;
}

export class WsClient {
  private socket: Socket | null = null;
  private url: string;
  private getAuthToken: () => string | null;

  constructor(config: WsClientConfig) {
    this.url = config.url;
    this.getAuthToken = config.getAuthToken || (() => null);
  }

  /**
   * Connect to WebSocket server.
   * Injects auth token into connection query.
   */
  connect(): void {
    if (this.socket?.connected) {
      return;
    }

    const token = this.getAuthToken();
    this.socket = io(this.url, {
      auth: token ? { token } : undefined,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
    });
  }

  /**
   * Disconnect from WebSocket server.
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  /**
   * Subscribe to a WebSocket event.
   * @param event - Event name (e.g., 'staff.updated', 'shift.published')
   * @param handler - Callback to invoke when event is received
   */
  on<T = unknown>(event: string, handler: (payload: T) => void): void {
    if (!this.socket) {
      console.warn('WebSocket not connected. Call connect() first.');
      return;
    }
    this.socket.on(event, handler);
  }

  /**
   * Unsubscribe from a WebSocket event.
   * @param event - Event name
   * @param handler - Callback to remove
   */
  off<T = unknown>(event: string, handler?: (payload: T) => void): void {
    if (!this.socket) {
      return;
    }
    if (handler) {
      this.socket.off(event, handler);
    } else {
      this.socket.off(event);
    }
  }

  /**
   * Check if connected to WebSocket server.
   */
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}
