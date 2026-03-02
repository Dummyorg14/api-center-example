/**
 * Configuration for PlatformClient initialization.
 *
 * Tribes provide these values from their environment. The PlatformClient
 * uses them to authenticate with the gateway and connect to Kafka.
 */
export interface PlatformClientConfig {
  /** Shared secret for authenticating with platform internal APIs */
  readonly apiKey: string;
  /** Base URL of the API Gateway (e.g., "http://api-gateway:3000/api") */
  readonly gatewayUrl: string;
  /** Kafka connection settings */
  readonly kafka: {
    readonly brokers: string[];
    readonly groupId: string;
    /** Optional — defaults to the groupId */
    readonly clientId?: string;
    readonly ssl?: boolean;
    readonly sasl?:
      | {
          readonly mechanism: 'plain';
          readonly username: string;
          readonly password: string;
        }
      | {
          readonly mechanism: 'scram-sha-256';
          readonly username: string;
          readonly password: string;
        }
      | {
          readonly mechanism: 'scram-sha-512';
          readonly username: string;
          readonly password: string;
        };
  };
}
