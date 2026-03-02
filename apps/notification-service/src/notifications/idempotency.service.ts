import { Injectable, Logger } from '@nestjs/common';

/**
 * IdempotencyService for notification-service.
 * Same pattern as auth-service — see auth-service/idempotency.service.ts for detailed docs.
 */
@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);
  private readonly processedEvents = new Map<string, number>();
  private readonly MAX_SIZE = 100_000;
  private readonly TTL_MS = 24 * 60 * 60 * 1000;

  isDuplicate(eventId: string): boolean {
    const existing = this.processedEvents.get(eventId);
    if (existing === undefined) {
      return false;
    }
    if (Date.now() - existing > this.TTL_MS) {
      this.processedEvents.delete(eventId);
      return false;
    }
    this.logger.debug(`Duplicate event detected: ${eventId}`);
    return true;
  }

  markProcessed(eventId: string): void {
    if (this.processedEvents.size >= this.MAX_SIZE) {
      this.evictOldest();
    }
    this.processedEvents.set(eventId, Date.now());
  }

  private evictOldest(): void {
    const now = Date.now();
    let evicted = 0;
    for (const [id, timestamp] of this.processedEvents.entries()) {
      if (now - timestamp > this.TTL_MS) {
        this.processedEvents.delete(id);
        evicted++;
      }
    }
    if (this.processedEvents.size >= this.MAX_SIZE) {
      const toRemove = Math.ceil(this.MAX_SIZE * 0.1);
      const iterator = this.processedEvents.keys();
      for (let i = 0; i < toRemove; i++) {
        const next = iterator.next();
        if (!next.done) {
          this.processedEvents.delete(next.value);
          evicted++;
        }
      }
    }
    this.logger.debug(`Evicted ${evicted} old event IDs from idempotency store`);
  }
}
