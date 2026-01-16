export interface NormalizedEvent {
  eventName: string;
  contractAddress: string;
  blockNumber: number;
  blockHash: string;
  transactionHash: string;
  transactionIndex: number;
  logIndex: number;
  timestamp: number;
  args: Record<string, any>;
  raw: {
    topics: string[];
    data: string;
  };
}

export interface StoredLog {
  cid: string;
  event: NormalizedEvent;
  storedAt: number;
}

export interface WorkerStats {
  totalEventsProcessed: number;
  lastProcessedBlock: number;
  lastProcessedAt: number;
  isRunning: boolean;
}

export interface Config {
  ethereum: {
    rpcUrl: string;
    contractAddress: string;
    startBlock?: number;
  };
  ipfs: {
    host: string;
    port: number;
    protocol: string;
    pinataApiKey?: string;
    pinataSecretKey?: string;
  };
  api: {
    port: number;
  };
  worker: {
    pollIntervalSeconds: number;
  };
  logging: {
    level: string;
  };
}
