import dotenv from 'dotenv';
import { Config } from '../types';

dotenv.config();

function getEnvVar(key: string, defaultValue?: string): string {
  const value = process.env[key] || defaultValue;
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function getEnvVarOptional(key: string, defaultValue?: string): string | undefined {
  return process.env[key] || defaultValue;
}

export const config: Config = {
  ethereum: {
    rpcUrl: getEnvVar('ETHEREUM_RPC_URL', 'https://eth.public-rpc.com'),
    contractAddress: getEnvVar('CONTRACT_ADDRESS', '0xdAC17F958D2ee523a2206206994597C13D831ec7'),
    startBlock: getEnvVarOptional('START_BLOCK') ? parseInt(getEnvVarOptional('START_BLOCK')!) : undefined,
  },
  ipfs: {
    host: getEnvVar('IPFS_HOST', '127.0.0.1'),
    port: parseInt(getEnvVar('IPFS_PORT', '5001')),
    protocol: getEnvVar('IPFS_PROTOCOL', 'http'),
    pinataApiKey: getEnvVarOptional('PINATA_API_KEY'),
    pinataSecretKey: getEnvVarOptional('PINATA_SECRET_KEY'),
  },
  api: {
    port: parseInt(getEnvVar('API_PORT', '3000')),
  },
  worker: {
    pollIntervalSeconds: parseInt(getEnvVar('POLL_INTERVAL_SECONDS', '6')),
  },
  logging: {
    level: getEnvVar('LOG_LEVEL', 'info'),
  },
};
