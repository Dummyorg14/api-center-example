import { Controller, Post, Body, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import { SendNotificationRequestDto, SendNotificationResponseDto } from '@platform/contracts';
import { NotificationService } from './notification.service';

@Controller()
export class NotificationController {
  private readonly logger = new Logger(NotificationController.name);

  constructor(private readonly notificationService: NotificationService) {}

  /**
   * POST /internal/notifications/send
   * Send a notification via email, SMS, or push.
   */
  @Post('send')
  @HttpCode(HttpStatus.ACCEPTED)
  async send(@Body() dto: SendNotificationRequestDto): Promise<SendNotificationResponseDto> {
    this.logger.debug(`Sending ${dto.type} notification to ${dto.to}`);
    return this.notificationService.send(dto);
  }
}
