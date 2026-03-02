import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from 'axios';
import { PLATFORM_HEADERS } from '@platform/contracts';
import { PlatformClientConfig } from './platform-client.config';

/**
 * HttpClient is the internal HTTP transport for PlatformClient.
 * It automatically attaches the platform API key to every request.
 */
export class HttpClient {
  private readonly client: AxiosInstance;

  constructor(private readonly config: PlatformClientConfig) {
    this.client = axios.create({
      baseURL: config.gatewayUrl,
      timeout: 30_000,
      headers: {
        'Content-Type': 'application/json',
        [PLATFORM_HEADERS.API_KEY]: config.apiKey,
      },
    });
  }

  async get<T>(path: string, config?: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.get<T>(path, config);
      return response.data;
    } catch (error) {
      throw this.normalizeError(error);
    }
  }

  async post<T>(path: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.post<T>(path, data, config);
      return response.data;
    } catch (error) {
      throw this.normalizeError(error);
    }
  }

  async put<T>(path: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.put<T>(path, data, config);
      return response.data;
    } catch (error) {
      throw this.normalizeError(error);
    }
  }

  async delete<T>(path: string, config?: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.delete<T>(path, config);
      return response.data;
    } catch (error) {
      throw this.normalizeError(error);
    }
  }

  /**
   * Normalize Axios errors into a consistent shape for consumers.
   */
  private normalizeError(error: unknown): Error {
    if (error instanceof AxiosError) {
      const status = error.response?.status;
      const data = error.response?.data as Record<string, unknown> | undefined;
      const message = (data?.['message'] as string) ?? error.message;
      const platformError = new Error(`[Platform ${status ?? 'NETWORK'}] ${message}`);
      (platformError as Error & { status?: number }).status = status;
      return platformError;
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
