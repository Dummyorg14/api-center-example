import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DescopeService } from './descope.service';
import { DescopeAuthGuard } from './descope-auth.guard';

@Module({
  imports: [ConfigModule],
  providers: [DescopeService, DescopeAuthGuard],
  exports: [DescopeService, DescopeAuthGuard],
})
export class DescopeModule {}
