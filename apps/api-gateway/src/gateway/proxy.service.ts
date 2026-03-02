import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { AxiosRequestConfig, AxiosError, Method } from 'axios';
import { firstValueFrom } from 'rxjs';
import { ValidatedUser, PLATFORM_HEADERS } from '@platform/contracts';
import { RouteRegistryService } from './route-registry.service';

/**
 * ProxyService handles the actual HTTP call forwarding from the gateway
 * to tribe internal endpoints.
 *
 * The flow:
 * 1. Gateway receives authenticated request
 * 2. DescopeAuthGuard validates token and attaches user to request
 * 3. GatewayController extracts the action and route params
 * 4. ProxyService strips the JWT, attaches platform headers, and forwards
 */
@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name);
  private readonly platformApiKey: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly routeRegistry: RouteRegistryService,
  ) {
    this.platformApiKey = this.configService.getOrThrow<string>('PLATFORM_API_KEY');
  }

  /**
   * Forward a request to a tribe's internal endpoint.
   *
   * @param action - The registered action name (e.g., "logistics.getShipmentStatus")
   * @param user   - The validated user from the auth guard
   * @param params - Path params to resolve in the endpoint URL
   * @param body   - Request body for POST/PUT/PATCH
   * @param query  - Query parameters to forward
   */
  async forward(
    action: string,
    user: ValidatedUser,
    params: Record<string, string> = {},
    body?: unknown,
    query?: Record<string, string>,
  ): Promise<{ status: number; data: unknown; headers: Record<string, string> }> {
    const route = this.routeRegistry.getRoute(action);

    if (!route) {
      throw new HttpException(
        { message: `Unknown action: ${action}`, error: 'Not Found' },
        HttpStatus.NOT_FOUND,
      );
    }

    const resolvedUrl = this.routeRegistry.resolveEndpoint(route.endpoint, params);

    const config: AxiosRequestConfig = {
      method: route.method as Method,
      url: resolvedUrl,
      headers: {
        'Content-Type': 'application/json',
        // Platform headers — tribe validates these via PlatformContextGuard
        [PLATFORM_HEADERS.API_KEY]: this.platformApiKey,
        [PLATFORM_HEADERS.USER_ID]: user.userId,
        [PLATFORM_HEADERS.USER_EMAIL]: user.email,
        [PLATFORM_HEADERS.USER_ROLES]: JSON.stringify(user.roles),
        [PLATFORM_HEADERS.TRIBE_ID]: user.tribeId,
      },
      params: query,
      data: body,
      // Don't throw on non-2xx — we forward the tribe's status code as-is
      validateStatus: () => true,
    };

    try {
      this.logger.debug(`Proxying [${action}] → ${route.method} ${resolvedUrl}`);

      const response = await firstValueFrom(this.httpService.request(config));

      this.logger.debug(
        `Proxy response [${action}] status=${response.status}`,
      );

      return {
        status: response.status,
        data: response.data,
        headers: response.headers as Record<string, string>,
      };
    } catch (error) {
      const axiosError = error as AxiosError;

      if (axiosError.code === 'ECONNREFUSED' || axiosError.code === 'ENOTFOUND') {
        this.logger.error(
          `Tribe service unreachable [${route.tribe}] at ${resolvedUrl}: ${axiosError.message}`,
        );
        throw new HttpException(
          { message: `Service ${route.tribe} is unreachable`, error: 'Service Unavailable' },
          HttpStatus.SERVICE_UNAVAILABLE,
        );
      }

      if (axiosError.code === 'ETIMEDOUT' || axiosError.code === 'ECONNABORTED') {
        this.logger.error(`Tribe service timeout [${route.tribe}] at ${resolvedUrl}`);
        throw new HttpException(
          { message: `Service ${route.tribe} timed out`, error: 'Gateway Timeout' },
          HttpStatus.GATEWAY_TIMEOUT,
        );
      }

      this.logger.error(
        `Unexpected proxy error [${action}]: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw new HttpException(
        { message: 'Internal gateway error', error: 'Internal Server Error' },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
