import {
  ValidateTokenResponseDto,
  UserRolesResponseDto,
  ValidateTokenRequestDto,
} from '@platform/contracts';
import { HttpClient } from '../http-client';

/**
 * AuthNamespace provides typed methods for interacting with the auth service.
 * Accessed via `platform.auth.validate(token)`, `platform.auth.getRoles(userId)`.
 */
export class AuthNamespace {
  constructor(private readonly http: HttpClient) {}

  /**
   * Validate a Descope token and get the decoded user context.
   * Calls POST /internal/auth/validate on the auth service.
   */
  async validate(token: string): Promise<ValidateTokenResponseDto> {
    const body: ValidateTokenRequestDto = { token };
    return this.http.post<ValidateTokenResponseDto>('/internal/auth/validate', body);
  }

  /**
   * Get the roles assigned to a user.
   * Calls GET /internal/auth/roles/:userId on the auth service.
   */
  async getRoles(userId: string): Promise<UserRolesResponseDto> {
    return this.http.get<UserRolesResponseDto>(`/internal/auth/roles/${encodeURIComponent(userId)}`);
  }
}
