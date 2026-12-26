
# 🏏 Krikbuzz Live

A mobile-friendly real-time cricket match centre built with React, Node.js, Express, MongoDB and WebSockets.

Krikbuzz Live provides a live scoreboard, ball-by-ball commentary, fan predictions, leaderboard, fan chat and an AI-powered match assistant.

## Features

### Live Match
- Live India vs Australia demo match.
- Ball-by-ball updates.
- Persistent ball history in MongoDB.
- Sequential ball IDs.
- WebSocket live updates.
- Reconnection and missed-ball replay.
- Runs, wickets, extras and legal-ball tracking.
- Two-innings demo simulator.

### Authentication
- Fan signup and login.
- Password hashing with bcrypt.
- JWT authentication.
- Fan and admin role fields.
- Protected API routes.

### Predictions and Leaderboard
- Predict the runs bucket for the next over.
- Supported buckets: 0-5, 6-10 and 11+.
- One prediction per user per over.
- Prediction locking after an over starts.
- Exact prediction: 10 points.
- Adjacent prediction: 3 points.
- Leaderboard based on completed overs.

### Fan Chat
- Persistent chat messages.
- Real-time message broadcasting.
- Maximum 5 messages within 10 seconds per user and match.
- Message moderation.
- HTTP 422 response for blocked content.

Note: The current rate limiter is in-memory and is intended for a single backend instance. Redis is recommended for multi-instance production deployment.

### AI Features
- AI-generated ball commentary using Gemini.
- Ask the Match API.
- Database-grounded responses.
- Fallback commentary when the AI provider is unavailable.
- Basic local moderation fallback.

AI quota note: Gemini Free Tier quota was exhausted during local development. Fallback mode was tested, but actual Gemini commentary and moderation must be verified again when API quota is available.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React |
| Build tool | Vite |
| Backend | Node.js |
| API framework | Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JWT |
| Password hashing | bcryptjs |
| Real-time communication | WebSocket (`ws`) |
| AI integration | Google Gemini API |
| HTTP client | Axios |

## Project Structure

```text
krikbuzz-live/
|
├── client/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── LiveMatch.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Signup.jsx
│   │   │   ├── FanChat.jsx
│   │   │   ├── AskMatch.jsx
│   │   │   └── PredictionPanel.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   └── App.css
│   └── package.json
|
├── server/
│   ├── middleware/
│   │   └── authMiddleware.js
│   ├── models/
│   │   ├── user.js
│   │   ├── Match.js
│   │   ├── Ball.js
│   │   ├── Prediction.js
│   │   └── ChatMessage.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── matchRoutes.js
│   │   ├── ballRoutes.js
│   │   ├── predictionRoutes.js
│   │   ├── chatRoutes.js
│   │   └── askRoutes.js
│   ├── services/
│   │   ├── aiMatchService.js
│   │   ├── aiModeration.js
│   │   └── aiQuota.js
│   ├── simulator/
│   │   └── ballSimulator.js
│   ├── websocket/
│   │   └── websocketServer.js
│   ├── contractTest.js
│   ├── loadTestWebSocket.js
│   ├── testGemini.js
│   └── server.js
|
├── README.md
└── ARCHITECTURE.md
```

## Requirements

- Node.js
- npm
- MongoDB Atlas account
- Google Gemini API key (for actual AI features)

## Installation

Clone the repository:

```bash
git clone YOUR_PUBLIC_GITHUB_REPOSITORY_URL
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

## Environment Variables

Create `server/.env`:

```env
PORT=5000
MONGO_URI=YOUR_MONGODB_CONNECTION_STRING
JWT_SECRET=YOUR_LONG_RANDOM_SECRET
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-3.8-flash
```

Never commit `.env` files, passwords, database credentials or API keys.

## Run the Application

### Start Backend

```bash
cd server
node server.js
```

Backend URL:

```text
http://localhost:5000
```

### Start Frontend

Open another terminal:

```bash
cd client
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/signup` | Register fan |
| POST | `/api/auth/login` | Login |
| GET | `/api/matches` | List matches |
| GET | `/api/matches/:id/balls?since=0` | Fetch ball history |
| WS | `/ws?matchId=demo&since=0` | Live ball updates |
| POST | `/api/matches/:id/predictions` | Submit prediction |
| GET | `/api/matches/:id/leaderboard` | Fetch leaderboard |
| GET | `/api/matches/:id/chat` | Fetch chat history |
| POST | `/api/matches/:id/chat` | Send chat message |
| POST | `/api/matches/:id/ask` | Ask the match |

Protected API requests require:

```text
Authorization: Bearer YOUR_JWT_TOKEN
```

## Testing

### API Contract Tests

```bash
cd server
node contractTest.js
```

### WebSocket Load Test

Run the backend first, then:

```bash
cd server
node loadTestWebSocket.js
```

### Gemini Connection Test

```bash
cd server
node testGemini.js
```

## Local Test Log

Verified during local development:

| Test | Result |
|---|---|
| Health API | Passed |
| Match API | Passed |
| Ball history API | Passed |
| Sequence ordering | Passed |
| Leaderboard API response | Passed |
| Chat history API | Passed |
| Ask Match response | Passed using database fallback |
| Prediction authentication | Passed |
| Chat authentication | Passed |
| WebSocket live message | Passed |
| Contract tests | 10/10 passed |
| WebSocket connections | 50/50 connected |
| Missing deliveries in local load test | 0 |
| Duplicate deliveries in local load test | 0 |
| Reconnection replay | Passed |
| Local P95 measured latency | 346 ms |
| Local maximum measured latency | 5824 ms |

The local load test is not a substitute for the evaluator's public deployment test. The maximum observed latency exceeded one second.

### AI Usage Log

AI provider: Google Gemini API.

Intended uses:
- Ball commentary.
- Fan chat moderation.
- Ask the Match responses.

Development observation:
- Gemini Free Tier returned HTTP 429 `RESOURCE_EXHAUSTED`.
- A quota-aware fallback was implemented.
- Actual Gemini generation and moderation require a successful API request and must be tested when quota is available.

Do not report fallback responses as Gemini-generated responses.

## Test Account

Create a fan account using the Signup page:

```text
POST /api/auth/signup
```

For evaluator access, create a dedicated test fan account and provide its login details through the submission's designated private or test-account field. Do not use personal account credentials.

## Current Limitations

- The demo simulator generates synthetic cricket deliveries.
- Player-level batting and bowling statistics are not fully modelled.
- Gemini Free Tier quota was exhausted during development.
- Chat moderation fallback is basic and is not a substitute for verified AI moderation.
- The current rate limiter is in-memory.
- The public deployment and evaluator-hosted 50-client test must be verified after deployment.

## Author

Developed as an AccioJob India AI Open Round 2 project.

Project name: Krikbuzz Live.
