import { Controller, Get } from '@nestjs/common';
import { Public } from '@platform/platform-guards';
import { HealthCheckResponseDto } from '@platform/contracts';

@Controller('/health')
export class HealthController {
  @Public()
  @Get()
  check(): HealthCheckResponseDto {
    return {
      status: 'ok',
      service: 'auth-service',
      timestamp: new Date().toISOString(),
    };
  }
}
