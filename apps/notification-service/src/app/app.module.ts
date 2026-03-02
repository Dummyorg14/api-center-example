import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { PlatformKafkaModule } from '@platform/kafka';
import { PlatformGuardsModule, PlatformContextGuard } from '@platform/platform-guards';
import { NotificationController } from '../notifications/notification.controller';
import { NotificationService } from '../notifications/notification.service';
import { NotificationEventConsumer } from '../notifications/notification-event.consumer';
import { EmailProvider } from '../notifications/providers/email.provider';
import { SmsProvider } from '../notifications/providers/sms.provider';
import { PushProvider } from '../notifications/providers/push.provider';
import { NotificationProviderFactory } from '../notifications/providers/provider.factory';
import { IdempotencyService } from '../notifications/idempotency.service';
import { HealthController } from '../health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    PlatformKafkaModule.forRoot({
      clientId: 'notification-service',
      groupId: 'notification-service-group',
    }),
    PlatformGuardsModule,
  ],
  controllers: [NotificationController, HealthController],
  providers: [
    NotificationService,
    NotificationEventConsumer,
    EmailProvider,
    SmsProvider,
    PushProvider,
    NotificationProviderFactory,
    IdempotencyService,
    {
      provide: APP_GUARD,
      useClass: PlatformContextGuard,
    },
  ],
})
export class AppModule {}
