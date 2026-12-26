# Krikbuzz Live 🏏

A real-time cricket match centre built using React, Node.js, Express, MongoDB and WebSockets.

## Features

- User signup and login using JWT authentication.
- Password hashing using bcrypt.
- Live cricket scoreboard.
- Ball-by-ball delivery history.
- MongoDB persistence.
- WebSocket live ball broadcasting.
- Sequence-based reconnect replay.
- Over run predictions.
- Prediction scoring and leaderboard.
- Real-time fan chat.
- Chat rate limiting and moderation.
- AI commentary using Google Gemini.
- Ask the Match assistant.
- Local fallback when Gemini quota is unavailable.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Database | MongoDB Atlas |
| Authentication | JWT, bcryptjs |
| Real-time | WebSocket (ws) |
| AI | Google Gemini API |
| HTTP client | Axios |

## Project Structure

```text
krikbuzz-live/
├── client/
│   └── src/
│       ├── pages/
│       └── services/
├── server/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── simulator/
│   ├── websocket/
│   ├── contractTest.js
│   ├── loadTestWebSocket.js
│   └── server.js
├── README.md
├── ARCHITECTURE.md
└── .gitignore
```

## Requirements

- Node.js
- npm
- MongoDB Atlas
- Google Gemini API key for live AI features

## Installation

Clone the repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd krikbuzz-live
```

Install backend dependencies:

```bash
cd server
npm install
```

Install frontend dependencies:

```bash
cd ../client
npm install
```

## Environment Configuration

Create `server/.env` using the `server/.env.example` file.

Required variables:

```env
PORT=5000
MONGO_URI=YOUR_MONGODB_URI
JWT_SECRET=YOUR_RANDOM_SECRET
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-3.8-flash
```

Never commit the actual `.env` file or expose API keys and database credentials.

## Running the Project

Start backend:

```bash
cd server
node server.js
```

Backend: http://localhost:5000

Start frontend in another terminal:

```bash
cd client
npm run dev
```

Frontend: http://localhost:5173

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Backend health check |
| POST | `/api/auth/signup` | Create user |
| POST | `/api/auth/login` | Login |
| GET | `/api/matches` | List matches |
| GET | `/api/matches/:id/balls?since=0` | Retrieve ball history |
| WS | `/ws?matchId=demo&since=0` | Live ball updates |
| POST | `/api/matches/:id/predictions` | Submit prediction |
| GET | `/api/matches/:id/leaderboard` | View leaderboard |
| GET | `/api/matches/:id/chat` | Chat history |
| POST | `/api/matches/:id/chat` | Send chat message |
| POST | `/api/matches/:id/ask` | Ask the match |

Protected endpoints require a Bearer JWT token.

## Prediction Scoring

- Exact bucket: 10 points.
- Adjacent bucket: 3 points.
- Other bucket: 0 points.

Supported buckets:

- 0-5 runs
- 6-10 runs
- 11+ runs

## Testing

Run API contract tests:

```bash
cd server
node contractTest.js
```

Run WebSocket load test:

```bash
cd server
node loadTestWebSocket.js
```

Test Gemini API:

```bash
cd server
node testGemini.js
```

## Local Testing Evidence

The following results were observed during local development:

| Test | Result |
|---|---|
| API contract tests | 10/10 passed |
| WebSocket connections | 50/50 connected |
| Missing messages in local load test | 0 |
| Duplicate messages in local load test | 0 |
| Reconnection replay | Passed |
| P95 measured latency | 346 ms |
| Maximum measured latency | 5824 ms |
| Chat message submission | Passed |
| Prediction submission | Passed |
| Ask Match database fallback | Passed |

The maximum observed latency exceeded one second. These local results do not replace testing on the public deployment.

## AI Usage

Google Gemini API is integrated for:

- Ball-by-ball commentary.
- Fan chat moderation.
- Ask the Match responses.

During development, the Gemini Free Tier returned HTTP 429 RESOURCE_EXHAUSTED. A quota-aware local fallback was added.

The fallback is not equivalent to actual Gemini AI. Successful Gemini generation and moderation must be verified when API quota is available.

## Known Limitations

- The simulator generates synthetic cricket deliveries.
- Complete batter-level statistics are not yet modelled.
- Gemini quota exhaustion affected actual AI feature testing.
- Local fallback moderation is basic and does not replace AI moderation.
- Rate limiting is currently in-memory.
- Redis-based multi-instance WebSocket broadcasting is not implemented.
- Public deployment and evaluator-hosted load testing remain to be verified.

## Project Information

Project: Krikbuzz Live  
Purpose: Real-time cricket match experience with predictions, fan chat and AI assistance.  
Developed for: AccioJob India AI Open Round 2.
