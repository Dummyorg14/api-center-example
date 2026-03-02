/**
 * ValidatedUser represents the decoded token context that the API Gateway
 * produces after Descope validation and forwards to downstream services.
 *
 * WHY a dedicated interface: Every service in the platform receives user context
 * the same way. This ensures type consistency whether user info comes from a JWT
 * decode or from forwarded x-* headers.
 */
export interface ValidatedUser {
  readonly userId: string;
  readonly email: string;
  readonly roles: readonly string[];
  readonly tribeId: string;
  /** Descope tenant ID, useful for multi-tenant setups */
  readonly tenantId?: string;
  /** Display name from the identity provider */
  readonly displayName?: string;
  /** Raw custom claims from the token — escape hatch for tribe-specific data */
  readonly customClaims?: Record<string, unknown>;
}

/**
 * Minimal shape of the forwarded platform headers.
 * The API Gateway strips the JWT and sends these instead.
 */
export interface PlatformForwardedHeaders {
  readonly 'x-platform-api-key': string;
  readonly 'x-user-id': string;
  readonly 'x-user-email': string;
  readonly 'x-user-roles': string; // JSON stringified string[]
  readonly 'x-tribe-id': string;
}
