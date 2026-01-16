# Ethereum Logger Service

A Node.js backend service that monitors Ethereum blockchain events, decodes them, stores logs in IPFS (via Pinata or local node), and provides a REST API for log retrieval.

## Features

- 🔗 **Ethereum Integration**: Connects to public Ethereum chain using ethers.js
- 🔍 **Event Decoding**: Automatically decodes Ethereum events using contract ABIs
- ⏱️ **Continuous Monitoring**: Runs as a background worker with 6-second polling interval
- 📝 **Normalized Logging**: Generates standardized JSON logs for each decoded event
- 🌐 **IPFS Storage**: 
  - **Pinata Integration**: Automatically pins logs to public IPFS via Pinata
  - **Local Fallback**: Uses local IPFS node or in-memory storage if Pinata is unavailable
- 🚀 **REST API**: Exposes endpoints to retrieve logs directly from IPFS using CID
- 🐳 **Docker Support**: Containerized for easy deployment
- 🧪 **Unit Tests**: Jest test suite for core logic

## Architecture

```
┌─────────────────┐
│  Ethereum RPC   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐      ┌──────────────┐
│ Ethereum Service│─────▶│   Decoder    │
└─────────────────┘      └──────┬───────┘
                                │
         ┌──────────────────────┘
         │
         ▼
┌─────────────────┐      ┌──────────────┐
│ Worker Service  │─────▶│ IPFS Service │
└─────────────────┘      └──────┬───────┘
                                │
         ┌──────────────────────┘
         │
         ▼
┌─────────────────┐
│   REST API      │
└─────────────────┘
```

## Prerequisites

- **Node.js** >= 18.0.0
- **Docker** (optional)
- **Pinata Account** (optional, for public IPFS storage)

## Installation

1. **Clone or navigate to the project directory**:
   ```bash
   cd /data/shiv/Logger-Servive-Project
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and configure your settings:
   - `ETHEREUM_RPC_URL`: Your Ethereum RPC endpoint
   - `CONTRACT_ADDRESS`: Smart contract address to monitor
   - `PINATA_API_KEY` & `PINATA_SECRET_KEY`: Your Pinata API keys (optional)
   - `IPFS_HOST`, `IPFS_PORT`: Local IPFS connection details (optional)

## Usage

### Development Mode

Run with auto-reload on file changes:

```bash
npm run dev
```

### Production Mode

Build and run:

```bash
npm run build
npm start
```

### Docker

Build the image:
```bash
docker build -t ethereum-logger .
```

Run the container:
```bash
docker run -p 3000:3000 --env-file .env ethereum-logger
```

### Testing

Run unit tests:
```bash
npm test
```

## API Endpoints

### Health Check

```http
GET /api/health
```

### Worker Statistics

```http
GET /api/stats
```

### Retrieve Log by CID

```http
GET /api/logs/:cid
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `ETHEREUM_RPC_URL` | Ethereum RPC endpoint | `https://eth.public-rpc.com` |
| `CONTRACT_ADDRESS` | Contract address to monitor | `0xdAC17F958D2ee523a2206206994597C13D831ec7` (USDT) |
| `PINATA_API_KEY` | Pinata API Key | - |
| `PINATA_SECRET_KEY` | Pinata Secret Key | - |
| `POLL_INTERVAL_SECONDS` | Worker polling interval | `6` |
| `LOG_LEVEL` | Logging level | `info` |

## Troubleshooting

### IPFS Connection Issues

- If Pinata keys are not provided, the service tries to connect to a local IPFS node.
- If local IPFS is unavailable, it falls back to in-memory storage (logs will be lost on restart).
- Check logs for "Log stored in Pinata IPFS" or "Log stored in local fallback".

## License

MIT
