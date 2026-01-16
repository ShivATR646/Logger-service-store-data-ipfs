import { ethers } from 'ethers';
import { config } from '../config';
import { logger } from '../utils/logger';
import { NormalizedEvent } from '../types';

// ERC20 Transfer event ABI for demonstration
const ERC20_ABI = [
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
];

export class EthereumService {
  private provider: ethers.JsonRpcProvider;
  private contract: ethers.Contract;
  private lastProcessedBlock: number = 0;

  constructor() {
    this.provider = new ethers.JsonRpcProvider(config.ethereum.rpcUrl);
    this.contract = new ethers.Contract(
      config.ethereum.contractAddress,
      ERC20_ABI,
      this.provider
    );
  }

  async initialize(): Promise<void> {
    try {
      const network = await this.provider.getNetwork();
      logger.info('Connected to Ethereum network', {
        chainId: network.chainId.toString(),
        name: network.name,
      });

      const currentBlock = await this.provider.getBlockNumber();
      this.lastProcessedBlock = config.ethereum.startBlock || currentBlock;
      logger.info('Ethereum service initialized', {
        currentBlock,
        startBlock: this.lastProcessedBlock,
      });
    } catch (error) {
      logger.error('Failed to initialize Ethereum service', { error });
      throw error;
    }
  }

  async fetchNewEvents(): Promise<NormalizedEvent[]> {
    try {
      const currentBlock = await this.provider.getBlockNumber();
      
      if (currentBlock <= this.lastProcessedBlock) {
        logger.debug('No new blocks to process', {
          currentBlock,
          lastProcessedBlock: this.lastProcessedBlock,
        });
        return [];
      }

      const fromBlock = this.lastProcessedBlock + 1;
      const toBlock = currentBlock;

      logger.info('Fetching events', { fromBlock, toBlock });

      // Query all events from the contract
      const filter = {
        address: config.ethereum.contractAddress,
        fromBlock,
        toBlock,
      };

      const logs = await this.provider.getLogs(filter);
      logger.info(`Found ${logs.length} raw logs`);

      const normalizedEvents: NormalizedEvent[] = [];

      const blockTimestamps = new Map<number, number>();

      for (const log of logs) {
        try {
          const parsedLog = this.contract.interface.parseLog({
            topics: log.topics as string[],
            data: log.data,
          });

          if (!parsedLog) {
            logger.debug('Log skipped (not in ABI)', {
              topic0: log.topics[0],
              txHash: log.transactionHash
            });
            continue;
          }

          let timestamp = blockTimestamps.get(log.blockNumber);
          if (!timestamp) {
            const block = await this.provider.getBlock(log.blockNumber);
            timestamp = block?.timestamp || Math.floor(Date.now() / 1000);
            blockTimestamps.set(log.blockNumber, timestamp);
          }
          
          const normalizedEvent: NormalizedEvent = {
            eventName: parsedLog.name,
            contractAddress: log.address,
            blockNumber: log.blockNumber,
            blockHash: log.blockHash,
            transactionHash: log.transactionHash,
            transactionIndex: log.transactionIndex,
            logIndex: log.index,
            timestamp,
            args: this.normalizeArgs(parsedLog.args),
            raw: {
              topics: log.topics as string[],
              data: log.data,
            },
          };

          normalizedEvents.push(normalizedEvent);
        } catch (parseError) {
          logger.warn('Failed to parse log', {
            transactionHash: log.transactionHash,
            logIndex: log.index,
            topic0: log.topics[0],
            error: parseError,
          });
        }
      }

      this.lastProcessedBlock = toBlock;
      logger.info(`Processed ${normalizedEvents.length} events`, {
        lastProcessedBlock: this.lastProcessedBlock,
      });

      return normalizedEvents;
    } catch (error) {
      logger.error('Error fetching events', { error });
      throw error;
    }
  }

  private normalizeArgs(args: ethers.Result): Record<string, any> {
    const normalized: Record<string, any> = {};
    
    args.forEach((value, index) => {
      const key = args.names?.[index] || `arg${index}`;
      
      if (typeof value === 'bigint') {
        normalized[key] = value.toString();
      } else if (value && typeof value === 'object' && 'toString' in value) {
        normalized[key] = value.toString();
      } else {
        normalized[key] = value;
      }
    });

    return normalized;
  }

  getLastProcessedBlock(): number {
    return this.lastProcessedBlock;
  }

  async getCurrentBlock(): Promise<number> {
    return await this.provider.getBlockNumber();
  }
}
