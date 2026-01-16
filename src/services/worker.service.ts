import { EthereumService } from './ethereum.service';
import { DecoderService } from './decoder.service';
import { IPFSService } from './ipfs.service';
import { logger } from '../utils/logger';
import { config } from '../config';
import { WorkerStats } from '../types';

export class WorkerService {
  private ethereumService: EthereumService;
  private decoderService: DecoderService;
  private ipfsService: IPFSService;
  private isRunning: boolean = false;
  private intervalId?: NodeJS.Timeout;
  private stats: WorkerStats = {
    totalEventsProcessed: 0,
    lastProcessedBlock: 0,
    lastProcessedAt: 0,
    isRunning: false,
  };

  constructor(
    ethereumService: EthereumService,
    decoderService: DecoderService,
    ipfsService: IPFSService
  ) {
    this.ethereumService = ethereumService;
    this.decoderService = decoderService;
    this.ipfsService = ipfsService;
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Worker is already running');
      return;
    }

    this.isRunning = true;
    this.stats.isRunning = true;
    logger.info('Starting worker service', {
      pollInterval: config.worker.pollIntervalSeconds,
    });

    // Run immediately on start
    await this.processEvents();

    // Then run on interval
    this.intervalId = setInterval(
      () => this.processEvents(),
      config.worker.pollIntervalSeconds * 1000
    );
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    logger.info('Stopping worker service');
    this.isRunning = false;
    this.stats.isRunning = false;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
  }

  private async processEvents(): Promise<void> {
    try {
      logger.debug('Processing events...');

      // Fetch new events from Ethereum
      const events = await this.ethereumService.fetchNewEvents();

      if (events.length === 0) {
        logger.debug('No new events to process');
        return;
      }

      logger.info(`Processing ${events.length} events`);

      // Process each event
      for (const event of events) {
        try {
          // Normalize the event
          const logEntry = this.decoderService.createLogEntry(event);

          // Store in IPFS
          const cid = await this.ipfsService.storeLog(logEntry);

          logger.info('Event processed and stored', {
            eventName: event.eventName,
            txHash: event.transactionHash,
            blockNumber: event.blockNumber,
            cid,
          });

          // Update stats
          this.stats.totalEventsProcessed++;
          this.stats.lastProcessedBlock = event.blockNumber;
          this.stats.lastProcessedAt = Date.now();
        } catch (error) {
          logger.error('Failed to process event', {
            error,
            txHash: event.transactionHash,
            blockNumber: event.blockNumber,
          });
          // Continue processing other events even if one fails
        }
      }

      logger.info('Batch processing complete', {
        eventsProcessed: events.length,
        totalProcessed: this.stats.totalEventsProcessed,
      });
    } catch (error) {
      logger.error('Error in worker process', { error });
      // Don't stop the worker on error, just log and continue
    }
  }

  getStats(): WorkerStats {
    return {
      ...this.stats,
      lastProcessedBlock: this.ethereumService.getLastProcessedBlock(),
    };
  }
}
