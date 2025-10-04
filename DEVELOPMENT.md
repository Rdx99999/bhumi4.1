# Local Development Setup with Cloudflare Wrangler

This guide explains how to set up and use local Cloudflare Worker development environment.

## Prerequisites

- Node.js and npm installed
- Wrangler CLI (installed as project dependency)

## Setup Instructions

### 1. Update Environment Variables

Add these variables to your `.env` file:

```bash
# Use local Wrangler worker (true = local, false = production API)
USE_LOCAL_WORKER=true

# Local Wrangler worker URL (default port is 8787)
LOCAL_WORKER_URL=http://localhost:8787
```

### 2. Initialize Local D1 Database (First Time Only)

The database has already been initialized with schema and sample data. If you need to reset it:

```bash
# Initialize schema (uses DB binding from wrangler.toml)
npm run worker:d1:init

# Seed with sample data
npm run worker:d1:seed
```

**Note:** The scripts use the `DB` binding name defined in `wrangler.toml`. When running with `--local` flag, Wrangler creates a local database in `.wrangler/state/v3/d1/`.

### 3. Start Development

You'll need **TWO terminal windows/tabs**:

#### Terminal 1: Start Cloudflare Worker (Local Backend)
```bash
npm run worker:dev
```

This starts the Cloudflare Worker on `http://localhost:8787`

#### Terminal 2: Start Express Server (Frontend + Proxy)
```bash
npm run dev
```

This starts the Express server on `http://localhost:5000` which proxies requests to the local worker.

## Available Scripts

### Worker Development
- `npm run worker:dev` - Start local Cloudflare Worker on port 8787
- `npm run worker:d1:init` - Initialize D1 database with schema
- `npm run worker:d1:seed` - Seed database with sample data
- `npm run worker:d1:query` - Execute custom SQL query

### Server Development
- `npm run dev` - Start Express server (uses local worker if `USE_LOCAL_WORKER=true`)
- `npm run build` - Build for production
- `npm run start` - Start production server

## Switching Between Local and Production

### Use Local Worker (Development)
In `.env`:
```bash
USE_LOCAL_WORKER=true
```

### Use Production Worker
In `.env`:
```bash
USE_LOCAL_WORKER=false
```

## Database Management

### View Database Data
The local D1 database is stored in `.wrangler/state/v3/d1/`

### Reset Database
```bash
# Delete the local database
rm -rf .wrangler/state/v3/d1/

# Re-initialize
npm run worker:d1:init
npm run worker:d1:seed
```

### Query Database
```bash
npm run worker:d1:query "SELECT * FROM services"
```

## API Testing

Once both servers are running, you can test the API:

```bash
# Test GET request
curl http://localhost:5000/api/services

# Test POST request (requires API code)
curl -X POST http://localhost:5000/api/services/create \
  -H "Content-Type: application/json" \
  -H "X-API-Code: YOUR_ADMIN_API_KEY" \
  -d '{"title":"Test Service","description":"Test","icon":"icon","features":["Feature 1"]}'
```

## Architecture

```
Frontend (Browser)
    ↓
Express Server (localhost:5000)
    ↓ (proxies requests)
Cloudflare Worker (localhost:8787)
    ↓
D1 Database (.wrangler/state/)
```

## Troubleshooting

### Worker not starting?
- Check if port 8787 is already in use
- Verify `wrangler.toml` configuration in `cloudflare-worker/` directory

### Express server not connecting to worker?
- Ensure `USE_LOCAL_WORKER=true` in `.env`
- Verify `LOCAL_WORKER_URL=http://localhost:8787` in `.env`
- Check both servers are running

### Database errors?
- Re-initialize the database: `npm run worker:d1:init`
- Check `.wrangler/state/v3/d1/` directory exists

## Production Deployment

When ready to deploy:

1. Set `USE_LOCAL_WORKER=false` in `.env`
2. Deploy Cloudflare Worker to production
3. Update `CLOUDFLARE_WORKER_URL` with your production worker URL
4. Build and deploy Express server
