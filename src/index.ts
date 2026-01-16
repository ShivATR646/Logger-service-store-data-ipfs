import { EthereumService } from './services/ethereum.service';
import { DecoderService } from './services/decoder.service';
import { IPFSService } from './services/ipfs.service';
import { WorkerService } from './services/worker.service';
import { APIServer } from './api/server';
import { initializeRoutes } from './api/routes/logs.routes';
import { logger } from './utils/logger';
import { config } from './config';

async function main() {
  logger.info('Starting Ethereum Logger Service');
  logger.info('Configuration', {
    ethereumRpc: config.ethereum.rpcUrl,
    contractAddress: config.ethereum.contractAddress,
    ipfsHost: `${config.ipfs.protocol}://${config.ipfs.host}:${config.ipfs.port}`,
    apiPort: config.api.port,
    pollInterval: config.worker.pollIntervalSeconds,
  });

  try {
    // Initialize services
    logger.info('Initializing services...');

    const ethereumService = new EthereumService();
    const decoderService = new DecoderService();
    const ipfsService = new IPFSService();
    const workerService = new WorkerService(
      ethereumService,
      decoderService,
      ipfsService
    );

    // Initialize Ethereum connection
    await ethereumService.initialize();

    // Initialize IPFS connection
    await ipfsService.initialize();

    // Initialize API routes with service dependencies
    initializeRoutes(ipfsService, workerService);

    // Start API server
    const apiServer = new APIServer();
    await apiServer.start();

    // Start worker
    await workerService.start();

    logger.info('All services started successfully');
    logger.info(`API available at http://localhost:${config.api.port}`);
    logger.info(`Worker polling every ${config.worker.pollIntervalSeconds} seconds`);

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}, shutting down gracefully...`);

      try {
        await workerService.stop();
        await apiServer.stop();
        logger.info('Shutdown complete');
        process.exit(0);
      } catch (error) {
        logger.error('Error during shutdown', { error });
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    logger.error('Failed to start service', { error });
    process.exit(1);
  }
}

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', { reason, promise });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', { error });
  process.exit(1);
});

main();
