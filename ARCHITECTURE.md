# Krikbuzz Live – Architecture

## 1. Overview

Krikbuzz Live is a real-time cricket match application.

The application uses React for the frontend, Node.js and Express for backend APIs, MongoDB Atlas for persistent storage, WebSockets for live delivery updates and Google Gemini API for AI capabilities.

## 2. System Architecture

```mermaid
flowchart TD
    A[Fan Browser - React] --> B[Express REST API]
    A --> C[WebSocket Client]

    B --> D[Authentication]
    B --> E[Match and Ball APIs]
    B --> F[Prediction APIs]
    B --> G[Chat APIs]
    B --> H[Ask Match API]

    D --> I[(MongoDB Atlas)]
    E --> I
    F --> I
    G --> I
    H --> I

    J[Ball Simulator] --> I
    J --> K[WebSocket Hub]

    K --> C

    G --> L[AI Moderation]
    J --> M[AI Commentary]
    H --> N[Match Assistant]

    L --> O[Gemini API]
    M --> O
    N --> O
```

## 3. Components

### Frontend

React and Vite provide:

- Signup and login.
- Match dashboard.
- Live scoreboard.
- Ball-by-ball commentary.
- Prediction interface.
- Leaderboard.
- Fan chat.
- Ask the Match interface.

### Backend

Express provides REST APIs for:

- Authentication.
- Match information.
- Ball history.
- Predictions.
- Leaderboard.
- Fan chat.
- Ask the Match.

### MongoDB

MongoDB stores:

- Users.
- Matches.
- Ball deliveries.
- Predictions.
- Chat messages.

### WebSocket Hub

The WebSocket server:

1. Accepts connections through `/ws`.
2. Associates clients with a match ID.
3. Reads the client's last received sequence.
4. Queries missed balls from MongoDB.
5. Replays saved balls in sequence order.
6. Broadcasts new ball events.
7. Broadcasts chat and commentary events.

### Ball Simulator

The simulator:

1. Generates simulated deliveries.
2. Calculates batter runs and extras.
3. Tracks legal balls.
4. Updates wickets and innings scores.
5. Saves each delivery to MongoDB.
6. Broadcasts the delivery through WebSocket.
7. Generates AI commentary asynchronously when the provider is available.

## 4. Data Models

### User

- name
- email
- password
- role

### Match

- name
- team1
- team2
- runs
- wickets
- overs
- legalBalls
- currentInnings
- cycle
- target
- maxOvers
- inningsScores

### Ball

- matchId
- seq
- cycle
- innings
- over
- ballInOver
- runs
- batterRuns
- extras
- extraType
- isLegal
- wickets
- wicketType
- commentary

A unique compound index protects the match and sequence combination.

### Prediction

- matchId
- cycle
- userId
- innings
- over
- bucket
- points

A compound unique index prevents repeated predictions by the same user for the same match cycle, innings and over.

### ChatMessage

- matchId
- userId
- userName
- text
- moderated

## 5. Real-time Ball Flow

```mermaid
sequenceDiagram
    participant S as Simulator
    participant DB as MongoDB
    participant W as WebSocket Hub
    participant F as Fan

    S->>DB: Save delivery
    S->>DB: Update scoreboard
    S->>W: Broadcast ball
    W->>F: Send ball event
    S->>DB: Save AI commentary
    S->>W: Broadcast commentary
    W->>F: Send commentary event
```

## 6. Reconnection Flow

```mermaid
sequenceDiagram
    participant F as Fan Browser
    participant W as WebSocket Server
    participant DB as MongoDB

    F->>W: Connect with last sequence
    W->>DB: Fetch balls after sequence
    DB-->>W: Return ordered ball records
    W-->>F: Replay missed balls
    W-->>F: Continue live updates
```

## 7. Security

- Password hashing uses bcrypt.
- JWT tokens authenticate protected actions.
- User identity is obtained from verified JWT claims.
- Signup should create fan accounts, not accept an arbitrary admin role.
- Secrets are stored in environment variables.
- Actual `.env` files are excluded from source control.
- Chat messages have a maximum length.
- Chat rate limiting is applied per user and match.

## 8. Design Decisions and Trade-offs

### MongoDB

MongoDB stores match and user data and provides persistence for ball history, predictions and chat.

### WebSocket

The `ws` package provides the WebSocket implementation required by the project contract.

### Sequence-based replay

Every saved ball has a sequence number. A reconnecting client provides its last received sequence to retrieve later deliveries.

### Asynchronous AI commentary

The delivery is stored and broadcast before the AI commentary request completes. This prevents the AI call from intentionally blocking the live ball broadcast.

### AI fallback

When Gemini quota is unavailable, the application uses local fallback commentary, database-backed answers and basic local message checks.

These fallbacks keep the demo available but are not equivalent to verified AI generation or AI moderation.

### Scalability

The current implementation uses a single backend instance and in-memory rate limiting. Redis Pub/Sub and shared distributed rate limiting are future improvements for multi-instance deployment.

## 9. Testing Evidence

Local tests recorded:

- 10 of 10 API contract tests passed.
- 50 of 50 WebSocket clients connected.
- Zero missing deliveries in the observed test.
- Zero duplicate messages in the observed test.
- Reconnection replay passed.
- P95 measured latency: 346 ms.
- Maximum measured latency: 5824 ms.

The maximum latency exceeded the one-second target. The test was performed locally and does not prove evaluator-hosted public deployment performance.

## 10. Known Limitations

- Synthetic ball simulation.
- Full player-level statistics are not modelled.
- Gemini Free Tier quota exhaustion affected AI verification.
- Basic local moderation fallback is not full AI moderation.
- In-memory rate limiting is limited to one process.
- Redis-based multi-instance fan-out remains future work.
- Public deployment must be verified separately.
