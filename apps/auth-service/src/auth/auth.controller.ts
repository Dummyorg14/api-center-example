import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import {
  ValidateTokenRequestDto,
  ValidateTokenResponseDto,
  UserRolesResponseDto,
  CreateUserRequestDto,
  CreateUserResponseDto,
} from '@platform/contracts';
import { AuthService } from './auth.service';

@Controller()
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly authService: AuthService) {}

  /**
   * POST /internal/auth/validate
   * Validates a Descope token and returns the decoded user context.
   */
  @Post('validate')
  @HttpCode(HttpStatus.OK)
  async validateToken(@Body() dto: ValidateTokenRequestDto): Promise<ValidateTokenResponseDto> {
    this.logger.debug('Validating token');
    const user = await this.authService.validateToken(dto.token);
    return {
      userId: user.userId,
      email: user.email,
      roles: user.roles,
      tribeId: user.tribeId,
      tenantId: user.tenantId,
      displayName: user.displayName,
    };
  }

  /**
   * GET /internal/auth/roles/:userId
   * Returns the roles assigned to a user.
   */
  @Get('roles/:userId')
  async getUserRoles(@Param('userId') userId: string): Promise<UserRolesResponseDto> {
    this.logger.debug(`Getting roles for user ${userId}`);
    return this.authService.getUserRoles(userId);
  }

  /**
   * POST /internal/auth/users
   * Creates a new user in Descope and publishes user.account.created event.
   */
  @Post('users')
  @HttpCode(HttpStatus.CREATED)
  async createUser(@Body() dto: CreateUserRequestDto): Promise<CreateUserResponseDto> {
    this.logger.debug(`Creating user ${dto.email}`);
    return this.authService.createUser(dto);
  }
}
