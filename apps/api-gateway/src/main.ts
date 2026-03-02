import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app/app.module';

const app = await NestFactory.create(AppModule, {
  logger: ['error', 'warn', 'log', 'debug', 'verbose'],
});

app.setGlobalPrefix('api');

app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
);

app.enableCors({
  origin: process.env['CORS_ORIGINS']?.split(',') ?? ['http://localhost:3000'],
  credentials: true,
});

const port = process.env['PORT'] ?? 3000;
await app.listen(port);

Logger.log(`API Gateway running on port ${port}`, 'Bootstrap');
