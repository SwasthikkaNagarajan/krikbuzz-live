
# Krikbuzz Live – Architecture

## 1. Overview

Krikbuzz Live is a real-time cricket match application.

It uses:
- React + Vite for the user interface.
- Node.js + Express for REST APIs.
- MongoDB Atlas for persistent data.
- WebSocket (`ws`) for live updates.
- JWT for authentication.
- Google Gemini API for AI features.

## 2. System Architecture

```mermaid
flowchart TD
    A[Fan Browser - React] --> B[Express REST API]
    A --> C[WebSocket Client]

    B --> D[Authentication Middleware]
    B --> E[Match and Ball Routes]
    B --> F[Prediction Routes]
    B --> G[Chat Routes]
    B --> H[Ask Match Route]

    E --> I[(MongoDB Atlas)]
    F --> I
    G --> I
    H --> I
    D --> I

    J[Ball Simulator] --> I
    J --> K[WebSocket Hub]

    K --> C

    G --> L[AI Moderation Service]
    J --> M[AI Commentary Service]
    H --> N[AI Match Assistant]

    L --> O[Google Gemini API]
    M --> O
    N --> O
```

## 3. Main Components

### Frontend
- Signup and login pages.
- Match dashboard.
- Live scoreboard.
- Ball-by-ball commentary.
- Over prediction panel.
- Live leaderboard.
- Fan chat.
- Ask the Match assistant.

### Backend
Express routes handle authentication, match data, ball history, predictions, chat and questions.

### WebSocket Hub
The WebSocket server:
1. Accepts connections at `/ws`.
2. Associates each client with a match ID.
3. Reads the client's last received sequence.
4. Replays missed balls in ascending sequence order.
5. Sends newly generated balls to connected clients.
6. Broadcasts chat messages and AI commentary updates.

### Ball Simulator
The simulator:
1. Generates a delivery.
2. Determines runs, extras and wickets.
3. Tracks legal deliveries separately.
4. Stores the delivery in MongoDB.
5. Updates the match score.
6. Broadcasts the delivery.
7. Requests AI commentary asynchronously.

## 4. Data Model

### User

| Field | Type | Purpose |
|---|---|---|
| name | String | User display name |
| email | String | Unique login email |
| password | String | Hashed password |
| role | String | fan or admin |

### Match

| Field | Type | Purpose |
|---|---|---|
| _id | String | Match identifier |
| team1 | String | First team |
| team2 | String | Second team |
| runs | Number | Current innings runs |
| wickets | Number | Current innings wickets |
| overs | Number | Displayed overs |
| legalBalls | Number | Legal deliveries |
| currentInnings | Number | Current innings number |
| cycle | Number | Demo match cycle |
| target | Number | Second innings target |
| maxOvers | Number | Innings overs limit |
| inningsScores | Array | Completed innings scores |

### Ball

| Field | Type | Purpose |
|---|---|---|
| matchId | String | Match reference |
| seq | Number | Increasing sequence |
| cycle | Number | Demo cycle |
| innings | Number | Innings number |
| over | Number | Zero-based over index |
| ballInOver | Number | Delivery position |
| runs | Number | Total delivery runs |
| batterRuns | Number | Batter runs |
| extras | Number | Extra runs |
| extraType | String | wide, no-ball, bye or leg-bye |
| isLegal | Boolean | Counts as a legal delivery |
| wickets | Number | Wickets on this delivery |
| commentary | String | Ball commentary |

A unique index is defined for:

```text
matchId + seq
```

### Prediction

| Field | Type | Purpose |
|---|---|---|
| matchId | String | Match reference |
| cycle | Number | Demo cycle |
| userId | ObjectId | Fan reference |
| innings | Number | Innings |
| over | Number | Predicted over |
| bucket | String | 0-5, 6-10 or 11+ |
| points | Number | Awarded prediction points |

A compound unique index prevents duplicate predictions for a user, match, cycle, innings and over.

### ChatMessage

| Field | Type | Purpose |
|---|---|---|
| matchId | String | Match reference |
| userId | ObjectId | Sender |
| userName | String | Display name |
| text | String | Message content |
| moderated | Boolean | Moderation status |

## 5. API Design

### Authentication
- Signup creates a fan account.
- Login validates the password.
- JWT is issued with user ID and role.
- Protected endpoints validate Bearer tokens.

### Live Match
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=:seq`
- `WS /ws?matchId=:id&since=:seq`

### Predictions
- `POST /api/matches/:id/predictions`
- `GET /api/matches/:id/leaderboard`

Scoring:
- Exact bucket: 10 points.
- Adjacent bucket: 3 points.
- Other bucket: 0 points.

Points are assigned after a completed over or completed innings.

### Fan Chat
- `GET /api/matches/:id/chat`
- `POST /api/matches/:id/chat`

Messages are persisted in MongoDB and broadcast through WebSocket.

### Ask Match
- `POST /api/matches/:id/ask`

Responses should be grounded in stored match facts. Unsupported information should not be invented.

## 6. Real-Time Event Flow

### Ball Update

```mermaid
sequenceDiagram
    participant S as Ball Simulator
    participant DB as MongoDB
    participant W as WebSocket Hub
    participant F as Fan Browser

    S->>DB: Save ball with sequence
    S->>DB: Update match score
    S->>W: Broadcast ball
    W->>F: Send type=ball
    S->>DB: Save AI commentary
    S->>W: Broadcast commentary
    W->>F: Send type=commentary
```

### Reconnection

```mermaid
sequenceDiagram
    participant F as Reconnecting Fan
    participant W as WebSocket Hub
    participant DB as MongoDB

    F->>W: Connect with last received seq
    W->>DB: Fetch balls where seq > since
    DB-->>W: Return ordered ball history
    W-->>F: Replay missed balls
    W-->>F: Send queued live events
```

## 7. Security

- Passwords are hashed before storage.
- JWT authentication protects user actions.
- User IDs are read from verified JWT claims.
- Signup should not accept an arbitrary admin role.
- Secrets are stored in environment variables.
- `.env` is excluded from Git.
- Chat messages have maximum length and rate limits.
- AI moderation must be available or fail safely.

## 8. Design Decisions and Trade-offs

### MongoDB
MongoDB stores user accounts, match records, balls, predictions and chat messages.

### WebSocket
The `ws` library is used instead of Socket.IO because the required contract specifies a WebSocket endpoint.

### Sequence-based replay
Each ball has an increasing sequence number. A reconnecting client supplies its last received sequence to retrieve missed deliveries.

### AI processing
AI commentary is performed asynchronously after the ball has been persisted and broadcast. AI latency does not intentionally block the main live-feed update.

### Fallback behaviour
Fallback commentary and local moderation allow the demo to continue during provider quota failures. They are not equivalent to successful AI generation or AI moderation.

### Scalability
The current implementation supports a single backend instance. Redis Pub/Sub and shared distributed rate limiting are future improvements for multiple instances.

## 9. Testing

Local verification recorded:

- 10 of 10 API contract tests passed.
- 50 of 50 WebSocket clients connected.
- 0 missing messages in the observed local test.
- 0 duplicate messages in the observed local test.
- Reconnection replay passed.
- P95 observed latency: 346 ms.
- Maximum observed latency: 5824 ms.

The maximum latency exceeded the one-second target. Public deployment load testing remains necessary.

## 10. Known Limitations

- The simulator creates synthetic deliveries.
- Batter identity and full player statistics are not yet modelled.
- Gemini quota exhaustion affected live AI verification.
- The local chat fallback is not full AI moderation.
- In-memory rate limiting is not shared between backend instances.
- Redis-based multi-instance fan-out is not implemented.
- Public deployment must be tested separately.

## 11. Future Improvements

- Redis Pub/Sub.
- Distributed chat rate limiting.
- Full player scorecards.
- Improved cricket extras and dismissal rules.
- PWA offline scorecard.
- Push notifications.
- More comprehensive automated unit and integration tests.
