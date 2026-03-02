/**
 * Route registry types for the API Gateway proxy.
 * Tribes register their internal endpoints with the gateway using this shape.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface TribeRoute {
  /** Which tribe owns this route */
  readonly tribe: string;
  /** Full internal URL including path params (use :paramName syntax) */
  readonly endpoint: string;
  /** HTTP method for the proxied call */
  readonly method: HttpMethod;
  /** Optional roles required to access this route */
  readonly roles?: readonly string[];
  /** Optional description for documentation */
  readonly description?: string;
}

export type TribeRouteRegistry = Record<string, TribeRoute>;
