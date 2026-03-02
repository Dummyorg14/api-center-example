import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app/app.module';

const app = await NestFactory.create(AppModule, {
  logger: ['error', 'warn', 'log', 'debug', 'verbose'],
});

app.setGlobalPrefix('internal/notifications');

app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
);

const port = process.env['PORT'] ?? 3020;
await app.listen(port);

Logger.log(`Notification Service running on port ${port}`, 'Bootstrap');
