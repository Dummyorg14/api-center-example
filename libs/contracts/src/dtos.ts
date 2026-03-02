import { IsString, IsOptional, IsArray, IsNotEmpty } from 'class-validator';

// ──────────────── Auth DTOs ────────────────

export class ValidateTokenRequestDto {
  @IsString()
  @IsNotEmpty()
  readonly token!: string;
}

export class ValidateTokenResponseDto {
  readonly userId!: string;
  readonly email!: string;
  readonly roles!: readonly string[];
  readonly tribeId!: string;
  readonly tenantId?: string;
  readonly displayName?: string;
}

export class UserRolesResponseDto {
  readonly userId!: string;
  readonly roles!: readonly string[];
}

export class CreateUserRequestDto {
  @IsString()
  @IsNotEmpty()
  readonly email!: string;

  @IsString()
  @IsNotEmpty()
  readonly displayName!: string;

  @IsArray()
  @IsString({ each: true })
  readonly roles!: string[];

  @IsString()
  @IsNotEmpty()
  readonly tribeId!: string;

  @IsOptional()
  @IsString()
  readonly tenantId?: string;
}

export class CreateUserResponseDto {
  readonly userId!: string;
  readonly email!: string;
  readonly roles!: readonly string[];
}

// ──────────────── Notification DTOs ────────────────

export class SendNotificationRequestDto {
  @IsString()
  @IsNotEmpty()
  readonly type!: 'email' | 'sms' | 'push';

  @IsString()
  @IsNotEmpty()
  readonly to!: string;

  @IsOptional()
  @IsString()
  readonly subject?: string;

  @IsString()
  @IsNotEmpty()
  readonly body!: string;

  @IsOptional()
  @IsString()
  readonly templateId?: string;

  @IsOptional()
  readonly templateData?: Record<string, unknown>;
}

export class SendNotificationResponseDto {
  readonly notificationId!: string;
  readonly status!: 'queued' | 'sent' | 'failed';
}

// ──────────────── Gateway DTOs ────────────────

export class GatewayErrorResponseDto {
  readonly statusCode!: number;
  readonly message!: string;
  readonly error!: string;
  readonly timestamp!: string;
  readonly path!: string;
}

// ──────────────── Health DTOs ────────────────

export class HealthCheckResponseDto {
  readonly status!: 'ok' | 'degraded' | 'down';
  readonly service!: string;
  readonly timestamp!: string;
  readonly details?: Record<string, unknown>;
}
