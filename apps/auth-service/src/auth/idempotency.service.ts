import { Injectable, Logger } from '@nestjs/common';

/**
 * IdempotencyService tracks processed event IDs to prevent double-processing.
 *
 * WHY in-memory instead of Redis: For a first production deployment, in-memory
 * with TTL eviction is sufficient for a single-instance service. When scaling
 * horizontally, swap this for a Redis-backed implementation. The interface
 * stays the same — consumers don't need to change.
 *
 * The Set is bounded by MAX_SIZE to prevent unbounded memory growth.
 * Events older than TTL_MS are considered safe to reprocess (they've been
 * committed to Kafka and won't reappear unless there's a consumer reset).
 */
@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);
  private readonly processedEvents = new Map<string, number>(); // eventId → timestamp
  private readonly MAX_SIZE = 100_000;
  private readonly TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

  /**
   * Check if an event has already been processed.
   * Returns true if the event is a duplicate.
   */
  isDuplicate(eventId: string): boolean {
    const existing = this.processedEvents.get(eventId);
    if (existing === undefined) {
      return false;
    }

    // Check if the entry has expired
    if (Date.now() - existing > this.TTL_MS) {
      this.processedEvents.delete(eventId);
      return false;
    }

    this.logger.debug(`Duplicate event detected: ${eventId}`);
    return true;
  }

  /**
   * Mark an event as processed.
   * Call this AFTER successfully processing the event.
   */
  markProcessed(eventId: string): void {
    // Evict oldest entries if we're at capacity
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

    // If TTL eviction wasn't enough, remove the oldest 10%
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
