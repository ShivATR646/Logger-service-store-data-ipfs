import { NormalizedEvent } from '../types';
import { logger } from '../utils/logger';

export class DecoderService {
  /**
   * Decode and normalize Ethereum events to a standardized JSON format
   * The EthereumService already does the heavy lifting of parsing,
   * this service adds additional normalization and validation
   */
  normalizeEvent(event: NormalizedEvent): NormalizedEvent {
    try {
      // Ensure all required fields are present
      const normalized: NormalizedEvent = {
        eventName: event.eventName,
        contractAddress: event.contractAddress.toLowerCase(),
        blockNumber: event.blockNumber,
        blockHash: event.blockHash,
        transactionHash: event.transactionHash,
        transactionIndex: event.transactionIndex,
        logIndex: event.logIndex,
        timestamp: event.timestamp,
        args: this.normalizeEventArgs(event.args),
        raw: event.raw,
      };

      logger.debug('Event normalized', {
        eventName: normalized.eventName,
        txHash: normalized.transactionHash,
      });

      return normalized;
    } catch (error) {
      logger.error('Error normalizing event', { error, event });
      throw error;
    }
  }

  /**
   * Normalize event arguments to ensure consistent JSON serialization
   */
  private normalizeEventArgs(args: Record<string, any>): Record<string, any> {
    const normalized: Record<string, any> = {};

    for (const [key, value] of Object.entries(args)) {
      if (typeof value === 'bigint') {
        normalized[key] = value.toString();
      } else if (value && typeof value === 'object' && 'toString' in value) {
        // Handle ethers BigNumber and similar objects
        normalized[key] = value.toString();
      } else if (Array.isArray(value)) {
        normalized[key] = value.map(v => 
          typeof v === 'bigint' ? v.toString() : v
        );
      } else {
        normalized[key] = value;
      }
    }

    return normalized;
  }

  /**
   * Create a complete log entry with metadata
   */
  createLogEntry(event: NormalizedEvent): object {
    return {
      version: '1.0',
      generatedAt: new Date().toISOString(),
      event: this.normalizeEvent(event),
    };
  }
}
