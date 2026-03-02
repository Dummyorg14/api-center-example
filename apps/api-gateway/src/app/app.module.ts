import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { HttpModule } from '@nestjs/axios';
import { DescopeModule } from '../descope/descope.module';
import { DescopeAuthGuard } from '../descope/descope-auth.guard';
import { RolesGuard } from '@platform/platform-guards';
import { GatewayController } from '../gateway/gateway.controller';
import { ProxyService } from '../gateway/proxy.service';
import { RouteRegistryService } from '../gateway/route-registry.service';
import { HealthController } from '../health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // ConfigService available everywhere without re-importing
      envFilePath: ['.env.local', '.env'],
    }),
    HttpModule.register({
      timeout: 30_000, // 30s timeout for proxied requests to tribe backends
      maxRedirects: 0, // Never follow redirects — tribes should return final responses
    }),
    DescopeModule,
  ],
  controllers: [GatewayController, HealthController],
  providers: [
    ProxyService,
    RouteRegistryService,
    // Global guards applied in order: auth first, then roles
    {
      provide: APP_GUARD,
      useClass: DescopeAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
