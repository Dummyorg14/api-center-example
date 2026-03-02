import { DynamicModule, Module, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PlatformClient } from './platform-client';
import { PlatformClientConfig } from './platform-client.config';

export const PLATFORM_CLIENT = Symbol('PLATFORM_CLIENT');

export interface PlatformClientModuleConfig {
  /**
   * If true, reads config from ConfigService environment variables:
   *   PLATFORM_API_KEY, PLATFORM_GATEWAY_URL, KAFKA_BROKERS, KAFKA_GROUP_ID, etc.
   * If false, uses the provided static config.
   */
  useEnv?: boolean;
  /** Static config — only used when useEnv is false */
  config?: PlatformClientConfig;
}

/**
 * PlatformClientModule is a NestJS dynamic module that registers PlatformClient
 * as an injectable dependency.
 *
 * Usage (environment-based — recommended):
 *   PlatformClientModule.forRoot({ useEnv: true })
 *
 * Usage (static config):
 *   PlatformClientModule.forRoot({ config: { apiKey: '...', gatewayUrl: '...', kafka: { ... } } })
 */
@Module({})
export class PlatformClientModule implements OnModuleDestroy {
  private static clientInstance: PlatformClient | null = null;

  static forRoot(options?: PlatformClientModuleConfig): DynamicModule {
    const resolvedOptions = options ?? { useEnv: true };

    return {
      module: PlatformClientModule,
      global: true, // Available everywhere — no need to import in every module
      providers: [
        {
          provide: PLATFORM_CLIENT,
          useFactory: (configService?: ConfigService): PlatformClient => {
            let config: PlatformClientConfig;

            if (resolvedOptions.useEnv !== false) {
              // Read from environment via ConfigService
              if (!configService) {
                throw new Error(
                  'PlatformClientModule.forRoot({ useEnv: true }) requires ConfigModule to be imported',
                );
              }

              const brokers = configService.getOrThrow<string>('PLATFORM_GATEWAY_URL');

              config = {
                apiKey: configService.getOrThrow<string>('PLATFORM_API_KEY'),
                gatewayUrl: brokers,
                kafka: {
                  brokers: configService
                    .getOrThrow<string>('KAFKA_BROKERS')
                    .split(','),
                  groupId: configService.getOrThrow<string>('KAFKA_GROUP_ID'),
                  clientId: configService.get<string>('KAFKA_CLIENT_ID'),
                  ssl: configService.get<string>('KAFKA_SSL', 'false') === 'true',
                  sasl: configService.get<string>('KAFKA_SASL_MECHANISM')
                    ? {
                        mechanism: configService.get<string>('KAFKA_SASL_MECHANISM') as
                          | 'plain'
                          | 'scram-sha-256'
                          | 'scram-sha-512',
                        username: configService.getOrThrow<string>('KAFKA_SASL_USERNAME'),
                        password: configService.getOrThrow<string>('KAFKA_SASL_PASSWORD'),
                      }
                    : undefined,
                },
              };
            } else if (resolvedOptions.config) {
              config = resolvedOptions.config;
            } else {
              throw new Error(
                'PlatformClientModule.forRoot() requires either useEnv: true or a static config',
              );
            }

            const client = new PlatformClient(config);
            PlatformClientModule.clientInstance = client;
            return client;
          },
          inject: [{ token: ConfigService, optional: true }],
        },
        {
          // Also provide PlatformClient class token for convenience
          provide: PlatformClient,
          useExisting: PLATFORM_CLIENT,
        },
      ],
      exports: [PLATFORM_CLIENT, PlatformClient],
    };
  }

  async onModuleDestroy(): Promise<void> {
    if (PlatformClientModule.clientInstance) {
      await PlatformClientModule.clientInstance.shutdown();
      PlatformClientModule.clientInstance = null;
    }
  }
}
