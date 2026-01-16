import { Router, Request, Response } from 'express';
import { IPFSService } from '../../services/ipfs.service';
import { WorkerService } from '../../services/worker.service';
import { logger } from '../../utils/logger';

const router = Router();

// These will be injected when the router is initialized
let ipfsService: IPFSService;
let workerService: WorkerService;

export function initializeRoutes(ipfs: IPFSService, worker: WorkerService): Router {
  ipfsService = ipfs;
  workerService = worker;
  return router;
}

/**
 * GET /api/health
 * Health check endpoint
 */
router.get('/health', async (_req: Request, res: Response) => {
  try {
    const ipfsHealthy = await ipfsService.healthCheck();
    const stats = workerService.getStats();

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        ipfs: ipfsHealthy ? 'healthy' : 'unhealthy',
        worker: stats.isRunning ? 'running' : 'stopped',
      },
    });
  } catch (error) {
    logger.error('Health check failed', { error });
    res.status(503).json({
      status: 'error',
      message: 'Service unhealthy',
    });
  }
});

/**
 * GET /api/stats
 * Get worker statistics
 */
router.get('/stats', (_req: Request, res: Response) => {
  try {
    const stats = workerService.getStats();
    res.json({
      ...stats,
      lastProcessedAtISO: new Date(stats.lastProcessedAt).toISOString(),
    });
  } catch (error) {
    logger.error('Failed to get stats', { error });
    res.status(500).json({
      error: 'Failed to retrieve statistics',
    });
  }
});

/**
 * GET /api/logs/:cid
 * Retrieve a log from IPFS by CID
 */
router.get('/logs/:cid', async (req: Request, res: Response) => {
  try {
    const { cid } = req.params;

    if (!cid) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'CID parameter is required',
      });
    }

    logger.info('Retrieving log from IPFS', { cid });

    const logData = await ipfsService.retrieveLog(cid);

    return res.json({
      cid,
      data: logData,
      retrievedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('Failed to retrieve log', { error, cid: req.params.cid });
    
    if (error.message?.includes('not found') || error.message?.includes('no link')) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Log not found in IPFS',
        cid: req.params.cid,
      });
    }

    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve log from IPFS',
    });
  }
});

export default router;
