import { SetMetadata } from '@nestjs/common';
import { METADATA_KEYS } from '@platform/contracts';

/**
 * @Public() decorator — marks a route as exempt from authentication.
 * Applied at the handler level. The DescopeAuthGuard checks for this metadata
 * and skips token validation when present.
 *
 * Usage:
 *   @Public()
 *   @Get('health')
 *   healthCheck() { ... }
 */
export const Public = () => SetMetadata(METADATA_KEYS.IS_PUBLIC, true);

/**
 * @Roles(...roles) decorator — declares which roles are required for a route.
 * The RolesGuard reads this metadata and compares against request.user.roles.
 *
 * Usage:
 *   @Roles('admin', 'platform-operator')
 *   @Post('users')
 *   createUser() { ... }
 */
export const Roles = (...roles: string[]) => SetMetadata(METADATA_KEYS.ROLES, roles);
