import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Query,
  Req,
  Res,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ValidatedUser } from '@platform/contracts';
import { ProxyService } from './proxy.service';
import { RouteRegistryService } from './route-registry.service';

/**
 * GatewayController is the wildcard entry point for all tribe-proxied requests.
 *
 * Client calls: POST /api/gateway/:action with optional JSON body and query params.
 * Alternatively: GET /api/gateway/:action/:param1/:param2 for read operations.
 *
 * WHY a single controller with action-based routing instead of per-tribe controllers:
 * Decouples the gateway from tribe implementation details. Adding a new tribe endpoint
 * only requires adding an entry to the route registry — no code changes in the gateway.
 */
@Controller('gateway')
export class GatewayController {
  private readonly logger = new Logger(GatewayController.name);

  constructor(
    private readonly proxyService: ProxyService,
    private readonly routeRegistry: RouteRegistryService,
  ) {}

  /**
   * Execute a registered action via POST.
   * Body is forwarded as-is to the tribe's internal endpoint.
   *
   * POST /api/gateway/:action
   */
  @Post(':action')
  async executeAction(
    @Param('action') action: string,
    @Body() body: unknown,
    @Query() query: Record<string, string>,
    @Req() req: Request & { user: ValidatedUser },
    @Res() res: Response,
  ): Promise<void> {
    this.logger.debug(`POST /${action} from user=${req.user.userId}`);

    // Extract path params from query string (tribe endpoints use :paramName in URLs)
    const pathParams = this.extractPathParams(query);
    const queryParams = this.extractQueryParams(query);

    const result = await this.proxyService.forward(action, req.user, pathParams, body, queryParams);

    res.status(result.status).json(result.data);
  }

  /**
   * Execute a registered action via GET with inline path params.
   *
   * GET /api/gateway/:action?orderId=123&productId=456
   */
  @Get(':action')
  async queryAction(
    @Param('action') action: string,
    @Query() query: Record<string, string>,
    @Req() req: Request & { user: ValidatedUser },
    @Res() res: Response,
  ): Promise<void> {
    this.logger.debug(`GET /${action} from user=${req.user.userId}`);

    const pathParams = this.extractPathParams(query);
    const queryParams = this.extractQueryParams(query);

    const result = await this.proxyService.forward(
      action,
      req.user,
      pathParams,
      undefined,
      queryParams,
    );

    res.status(result.status).json(result.data);
  }

  /**
   * List all registered routes — useful for tribe developers during integration.
   * This endpoint itself could be protected with @Roles('admin') in production.
   */
  @Get()
  listRoutes(): Record<string, unknown> {
    return {
      routes: this.routeRegistry.getAllRoutes(),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Path params are prefixed with "_p_" in query string to distinguish them
   * from regular query params. e.g., ?_p_orderId=123&limit=10
   *
   * WHY a prefix convention: Avoids collision between path params and query params.
   * The tribe's endpoint template uses :orderId, so the client sends _p_orderId.
   */
  private extractPathParams(query: Record<string, string>): Record<string, string> {
    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries(query)) {
      if (key.startsWith('_p_')) {
        params[key.slice(3)] = value;
      }
    }
    return params;
  }

  private extractQueryParams(query: Record<string, string>): Record<string, string> {
    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries(query)) {
      if (!key.startsWith('_p_')) {
        params[key] = value;
      }
    }
    return params;
  }
}
