import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { PlatformKafkaModule } from '@platform/kafka';
import { PlatformGuardsModule, PlatformContextGuard } from '@platform/platform-guards';
import { AuthController } from '../auth/auth.controller';
import { AuthService } from '../auth/auth.service';
import { DescopeProviderService } from '../auth/descope-provider.service';
import { IdempotencyService } from '../auth/idempotency.service';
import { UserEventConsumer } from '../auth/user-event.consumer';
import { HealthController } from '../health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    PlatformKafkaModule.forRoot({
      clientId: 'auth-service',
      groupId: 'auth-service-group',
    }),
    PlatformGuardsModule,
  ],
  controllers: [AuthController, HealthController],
  providers: [
    AuthService,
    DescopeProviderService,
    IdempotencyService,
    UserEventConsumer,
    // Protect all /internal/* routes with platform API key validation
    {
      provide: APP_GUARD,
      useClass: PlatformContextGuard,
    },
  ],
})
export class AppModule {}
