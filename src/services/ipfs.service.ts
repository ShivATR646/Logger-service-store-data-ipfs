import { create, IPFSHTTPClient } from 'ipfs-http-client';
import { config } from '../config';
import { logger } from '../utils/logger';

export class IPFSService {
  private client: IPFSHTTPClient;
  private localStore: Map<string, object> = new Map();

  constructor() {
    const url = `${config.ipfs.protocol}://${config.ipfs.host}:${config.ipfs.port}`;
    
    this.client = create({
      url,
    });

    logger.info('IPFS client initialized', { url });
  }

  async initialize(): Promise<void> {
    try {
      // Test connection by getting node ID
      const { id, agentVersion } = await this.client.id();
      logger.info('Connected to IPFS node', { id, agentVersion });
    } catch (error) {
      logger.error('Failed to connect to IPFS', { error });
      logger.warn('IPFS service will continue, but storage operations may fail');
      // Don't throw - allow service to start even if IPFS is temporarily unavailable
    }
  }

  /**
   * Store a log object in IPFS and return its CID
   */
  async storeLog(logData: object): Promise<string> {
    // Try Pinata first if configured
    if (config.ipfs.pinataApiKey && config.ipfs.pinataSecretKey) {
      try {
        const response = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'pinata_api_key': config.ipfs.pinataApiKey,
            'pinata_secret_api_key': config.ipfs.pinataSecretKey,
          },
          body: JSON.stringify({
            pinataContent: logData,
            pinataMetadata: {
              name: `log-${Date.now()}`,
            },
          }),
        });

        if (!response.ok) {
          throw new Error(`Pinata API error: ${response.statusText}`);
        }

        const result = await response.json() as any;
        const cid = result.IpfsHash;
        logger.info('Log stored in Pinata IPFS', { cid });
        return cid;
      } catch (error) {
        logger.error('Failed to store log in Pinata', { error });
        logger.warn('Falling back to local IPFS/storage');
      }
    }

    try {
      const jsonString = JSON.stringify(logData, null, 2);
      const buffer = Buffer.from(jsonString);

      const result = await this.client.add(buffer, {
        pin: true, // Pin the content to prevent garbage collection
      });

      const cid = result.cid.toString();
      logger.info('Log stored in local IPFS node', { cid, size: buffer.length });

      return cid;
    } catch (error) {
      logger.warn('Failed to store log in local IPFS, using local fallback', { error });
      
      // Fallback to local storage
      const mockCid = `local-${Date.now()}-${Math.random().toString(36).substring(7)}`;
      this.localStore.set(mockCid, logData);
      
      logger.info('Log stored in local fallback', { cid: mockCid });
      return mockCid;
    }
  }

  /**
   * Retrieve a log from IPFS by its CID
   */
  async retrieveLog(cid: string): Promise<object> {
    try {
      // Check local store first
      if (cid.startsWith('local-')) {
        const log = this.localStore.get(cid);
        if (!log) {
          throw new Error(`Log not found in local store: ${cid}`);
        }
        logger.debug('Log retrieved from local store', { cid });
        return log;
      }

      logger.debug('Retrieving log from IPFS', { cid });

      // Try public gateway first (since we are likely using Pinata)
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout

        const response = await fetch(`https://gateway.pinata.cloud/ipfs/${cid}`, {
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (response.ok) {
          const logData = await response.json();
          logger.debug('Log retrieved from IPFS gateway', { cid });
          return logData as object;
        }
      } catch (gatewayError) {
        logger.warn('Failed to retrieve from gateway, trying local node', { cid, error: gatewayError });
      }

      // Fallback to local node
      const chunks: Uint8Array[] = [];
      for await (const chunk of this.client.cat(cid)) {
        chunks.push(chunk);
      }

      const buffer = Buffer.concat(chunks);
      const jsonString = buffer.toString('utf-8');
      const logData = JSON.parse(jsonString);

      logger.debug('Log retrieved from local IPFS node', { cid, size: buffer.length });

      return logData;
    } catch (error) {
      logger.error('Failed to retrieve log from IPFS', { error, cid });
      throw error;
    }
  }

  /**
   * Check if IPFS node is accessible
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.client.id();
      return true;
    } catch (error) {
      logger.error('IPFS health check failed', { error });
      return false;
    }
  }
}
