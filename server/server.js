
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const http = require("http");

require("dotenv").config();

const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors());
app.use(express.json({ limit: "100kb" }));
app.disable("x-powered-by");

// Existing routes
const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const ballRoutes = require("./routes/ballRoutes");

// Feature routes
const predictionRoutes = require("./routes/predictionRoutes");
const chatRoutes = require("./routes/chatRoutes");
const askRoutes = require("./routes/askRoutes");

// Simulator
const startSimulator = require("./simulator/ballSimulator");

// WebSocket
const {
    initializeWebSocket
} = require("./websocket/websocketServer");

// Register API routes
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

// Required health endpoint
app.get("/api/health", (req, res) => {
    res.json({
        status: "ok"
    });
});

// Unknown API routes
app.use((req, res) => {
    res.status(404).json({
        message: "API endpoint not found"
    });
});

// Global error handler
app.use((error, req, res, next) => {
    console.error("Server error:", error.message);

    if (res.headersSent) {
        return next(error);
    }

    res.status(500).json({
        message: "Internal server error"
    });
});

// Handle port errors without an unhandled exception.
server.on("error", error => {
    if (error.code === "EADDRINUSE") {
        console.error(
            "Port 5000 is already in use. Stop the old server first."
        );
    } else {
        console.error("HTTP server error:", error.message);
    }
});

// Connect MongoDB and start server.
async function startServer() {
    try {
        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing from .env");
        }

        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB connected!");

        initializeWebSocket(server);

        const PORT = process.env.PORT || 5000;

        server.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);

            console.log("Auth routes registered!");
            console.log("Match routes registered!");
            console.log("Ball routes registered!");
            console.log("Prediction routes registered!");
            console.log("Chat routes registered!");
            console.log("Ask Match route registered!");

            startSimulator();
        });

    } catch (error) {
        console.error(
            "Server startup failed:",
            error.message
        );
    }
}

startServer();
