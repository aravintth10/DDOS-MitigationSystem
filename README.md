# DDoS Protection System

A real-time DDoS protection and monitoring system with anomaly detection, rate limiting, and automated IP blocking.

## Project Structure

```
GDSC_WHIZZCODERS/
├── frontend/              # Vite + React frontend
│   ├── src/
│   │   ├── components/
│   │   │   └── Dashboard.jsx
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── package.json
├── backend/               # FastAPI backend
│   ├── main.py
│   ├── requirements.txt
│   └── Dockerfile
└── docker-compose.yml
```

## Features

- **Real-time Traffic Monitoring** - Track RPS, response times, error rates
- **Z-score Anomaly Detection** - Statistical analysis to detect unusual patterns
- **Automatic Rate Limiting** - Per-IP request throttling
- **IP Blocking System** - Automatic and manual IP blocking
- **Challenge System** - CAPTCHA challenges for suspicious IPs
- **Redis TimeSeries** - Efficient metrics storage
- **Interactive Dashboard** - Real-time charts and alerts

## DDoS Mitigation Mechanisms

1. **Rate Limiting**: 100 requests/minute per IP (configurable)
2. **Anomaly Detection**: Z-score based detection (threshold: 3.0)
3. **Auto-blocking**: IPs with anomalous behavior are automatically blocked
4. **Challenge Mode**: High-traffic IPs receive CAPTCHA challenges
5. **Manual Controls**: Block/unblock IPs via API

## Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)
- Python 3.9+ (for local development)

## Quick Start with Docker

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

Access the application:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- Redis Insight: http://localhost:8001

## Local Development

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 5000
```

### Redis

```bash
docker run -d -p 6379:6379 redis/redis-stack:latest
```

## API Endpoints

- `GET /api/metrics` - Get dashboard metrics
- `GET /api/anomalies` - Get detected anomalies
- `POST /api/mitigate` - Add mitigation action (block/challenge/unblock)
- `GET /health` - Health check

## Configuration

Environment variables in `docker-compose.yml`:
- `REDIS_HOST` - Redis server host (default: redis)
- `REDIS_PORT` - Redis server port (default: 6379)

Constants in `backend/main.py`:
- `RATE_LIMIT_MAX_REQUESTS` - Max requests per window (default: 100)
- `RATE_LIMIT_WINDOW` - Time window in seconds (default: 60)
- `ZSCORE_THRESHOLD` - Anomaly detection threshold (default: 3.0)
- `BLOCK_DURATION` - Auto-block duration in seconds (default: 3600)

## Build for Production

### Frontend

```bash
cd frontend
npm run build
```

The build output will be in `frontend/dist/`

### Backend

The backend is production-ready with the existing Dockerfile.

## License

See LICENSE file for details.
