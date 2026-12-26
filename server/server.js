
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const http = require("http");

require("dotenv").config();

const app = express();
const server = http.createServer(app);

// Production frontend URL, or comma-separated allowed origins.
const allowedOrigins = (process.env.CLIENT_URL || "")
    .split(",")
    .map(origin => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        // Allow local tools and same-origin requests.
        if (!origin) {
            return callback(null, true);
        }

        // Allow all origins during local setup if CLIENT_URL is absent.
        if (allowedOrigins.length === 0) {
            return callback(null, true);
        }

        if (allowedOrigins.includes(origin.replace(/\/$/, ""))) {
            return callback(null, true);
        }

        return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "100kb" }));
app.disable("x-powered-by");

// Routes
const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const ballRoutes = require("./routes/ballRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const chatRoutes = require("./routes/chatRoutes");
const askRoutes = require("./routes/askRoutes");

// Simulator
const startSimulator = require("./simulator/ballSimulator");

// WebSocket
const {
    initializeWebSocket
} = require("./websocket/websocketServer");

// Register routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", ballRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askRoutes);

// Home
app.get("/", (req, res) => {
    res.send("Welcome to Krikbuzz Live API!");
});

// Health check
app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
});

// Unknown routes
app.use((req, res) => {
    res.status(404).json({
        message: "API endpoint not found"
    });
});

// Error handler
app.use((error, req, res, next) => {
    console.error("Server error:", error.message);

    if (res.headersSent) {
        return next(error);
    }

    if (error.message === "Origin not allowed by CORS") {
        return res.status(403).json({
            message: "Origin not allowed"
        });
    }

    res.status(500).json({
        message: "Internal server error"
    });
});

async function startServer() {
    try {
        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing");
        }

        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB connected!");

        initializeWebSocket(server);

        const PORT = process.env.PORT || 5000;
        const HOST = "0.0.0.0";

        server.listen(PORT, HOST, () => {
            console.log(`Server running on ${HOST}:${PORT}`);

            console.log("Auth routes registered!");
            console.log("Match routes registered!");
            console.log("Ball routes registered!");
            console.log("Prediction routes registered!");
            console.log("Chat routes registered!");
            console.log("Ask Match route registered!");

            startSimulator();
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}

server.on("error", error => {
    console.error("HTTP server error:", error.message);
    process.exit(1);
});

startServer();
