import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TribeRoute, TribeRouteRegistry } from '@platform/contracts';

/**
 * RouteRegistryService manages the mapping of platform action names to tribe
 * internal endpoints.
 *
 * WHY a service instead of a static config: This allows us to eventually load
 * routes from a database or config server. For now it loads from a static
 * definition, but the interface is ready for dynamic registration.
 */
@Injectable()
export class RouteRegistryService {
  private readonly logger = new Logger(RouteRegistryService.name);
  private readonly registry: TribeRouteRegistry;

  constructor(private readonly configService: ConfigService) {
    // Base URLs from environment — allows different URLs per environment
    const logisticsUrl = this.configService.get<string>(
      'TRIBE_LOGISTICS_URL',
      'http://tribe-logistics-internal:3001',
    );
    const inventoryUrl = this.configService.get<string>(
      'TRIBE_INVENTORY_URL',
      'http://tribe-inventory-internal:3002',
    );
    const paymentsUrl = this.configService.get<string>(
      'TRIBE_PAYMENTS_URL',
      'http://tribe-payments-internal:3003',
    );

    this.registry = {
      // ──────────────── Logistics Tribe ────────────────
      'logistics.getShipmentStatus': {
        tribe: 'tribe-logistics',
        endpoint: `${logisticsUrl}/internal/shipments/:orderId/status`,
        method: 'GET',
        description: 'Get shipment status by order ID',
      },
      'logistics.createShipment': {
        tribe: 'tribe-logistics',
        endpoint: `${logisticsUrl}/internal/shipments`,
        method: 'POST',
        description: 'Create a new shipment',
      },
      'logistics.cancelShipment': {
        tribe: 'tribe-logistics',
        endpoint: `${logisticsUrl}/internal/shipments/:shipmentId/cancel`,
        method: 'POST',
        description: 'Cancel a shipment',
      },

      // ──────────────── Inventory Tribe ────────────────
      'inventory.checkStock': {
        tribe: 'tribe-inventory',
        endpoint: `${inventoryUrl}/internal/inventory/:productId`,
        method: 'GET',
        description: 'Check stock for a product',
      },
      'inventory.reserveStock': {
        tribe: 'tribe-inventory',
        endpoint: `${inventoryUrl}/internal/inventory/:productId/reserve`,
        method: 'POST',
        description: 'Reserve stock for an order',
      },
      'inventory.releaseStock': {
        tribe: 'tribe-inventory',
        endpoint: `${inventoryUrl}/internal/inventory/:productId/release`,
        method: 'POST',
        description: 'Release previously reserved stock',
      },

      // ──────────────── Payments Tribe ────────────────
      'payments.processPayment': {
        tribe: 'tribe-payments',
        endpoint: `${paymentsUrl}/internal/payments/process`,
        method: 'POST',
        description: 'Process a payment',
      },
      'payments.refund': {
        tribe: 'tribe-payments',
        endpoint: `${paymentsUrl}/internal/payments/:paymentId/refund`,
        method: 'POST',
        description: 'Refund a payment',
      },
      'payments.getStatus': {
        tribe: 'tribe-payments',
        endpoint: `${paymentsUrl}/internal/payments/:paymentId`,
        method: 'GET',
        description: 'Get payment status',
      },
    };

    this.logger.log(`Route registry initialized with ${Object.keys(this.registry).length} routes`);
  }

  /**
   * Look up a tribe route by its action name.
   * Returns undefined if the action is not registered.
   */
  getRoute(action: string): TribeRoute | undefined {
    return this.registry[action];
  }

  /**
   * Get all registered routes — useful for documentation or admin endpoints.
   */
  getAllRoutes(): TribeRouteRegistry {
    return { ...this.registry };
  }

  /**
   * Resolve path parameters in an endpoint URL.
   * e.g., "/internal/shipments/:orderId/status" + { orderId: "123" } → "/internal/shipments/123/status"
   */
  resolveEndpoint(endpoint: string, params: Record<string, string>): string {
    let resolved = endpoint;
    for (const [key, value] of Object.entries(params)) {
      resolved = resolved.replace(`:${key}`, encodeURIComponent(value));
    }
    return resolved;
  }
}
