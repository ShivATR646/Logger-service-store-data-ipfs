import { DecoderService } from '../services/decoder.service';
import { NormalizedEvent } from '../types';

describe('DecoderService', () => {
  let decoderService: DecoderService;

  beforeEach(() => {
    decoderService = new DecoderService();
  });

  const mockEvent: NormalizedEvent = {
    eventName: 'Transfer',
    contractAddress: '0xdac17f958d2ee523a2206206994597c13d831ec7',
    blockNumber: 123456,
    blockHash: '0xabc',
    transactionHash: '0xdef',
    transactionIndex: 1,
    logIndex: 0,
    timestamp: 1700000000,
    args: {
      from: '0x123',
      to: '0x456',
      value: '1000000000000000000', // 1 ETH
    },
    raw: {
      topics: ['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'],
      data: '0x0000000000000000000000000000000000000000000000000de0b6b3a7640000',
    },
  };

  describe('normalizeEvent', () => {
    it('should correctly normalize an event', () => {
      const normalized = decoderService.normalizeEvent(mockEvent);

      expect(normalized).toBeDefined();
      expect(normalized.eventName).toBe('Transfer');
      expect(normalized.contractAddress).toBe(mockEvent.contractAddress.toLowerCase());
      expect(normalized.args.value).toBe('1000000000000000000');
    });

    it('should handle BigInt in args', () => {
      const eventWithBigInt = {
        ...mockEvent,
        args: {
          ...mockEvent.args,
          value: BigInt('1000000000000000000'),
        },
      };

      const normalized = decoderService.normalizeEvent(eventWithBigInt);
      expect(normalized.args.value).toBe('1000000000000000000');
    });
  });

  describe('createLogEntry', () => {
    it('should create a versioned log entry', () => {
      const logEntry = decoderService.createLogEntry(mockEvent) as any;

      expect(logEntry.version).toBe('1.0');
      expect(logEntry.generatedAt).toBeDefined();
      expect(logEntry.event).toBeDefined();
      expect(logEntry.event.eventName).toBe('Transfer');
    });
  });
});
