import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PlatformContextGuard } from './platform-context.guard';
import { RolesGuard } from './roles.guard';

/**
 * PlatformGuardsModule exports the guards tribes need for their /internal routes.
 *
 * Tribes import this module and apply PlatformContextGuard globally or per-controller.
 * RolesGuard is also exported for fine-grained role checks on specific endpoints.
 */
@Module({
  imports: [ConfigModule],
  providers: [PlatformContextGuard, RolesGuard],
  exports: [PlatformContextGuard, RolesGuard],
})
export class PlatformGuardsModule {}
