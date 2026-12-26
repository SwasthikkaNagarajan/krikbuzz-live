
const WebSocket = require("ws");
const Ball = require("../models/Ball");

let wss = null;

function sendJson(client, data) {
    if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(data));
    }
}

function sendOrQueue(client, event) {
    if (client.readyState !== WebSocket.OPEN) return;

    if (!client.ready) {
        client.pendingEvents.push(event);
    } else {
        sendJson(client, event);
    }
}

function initializeWebSocket(server) {
    if (wss) return;

    wss = new WebSocket.Server({
        noServer: true,
        maxPayload: 64 * 1024
    });

    server.on("upgrade", (request, socket, head) => {
        try {
            const url = new URL(
                request.url,
                `http://${request.headers.host}`
            );

            if (url.pathname !== "/ws") {
                socket.destroy();
                return;
            }

            wss.handleUpgrade(request, socket, head, ws => {
                wss.emit("connection", ws, request);
            });
        } catch (error) {
            socket.destroy();
        }
    });

    wss.on("connection", async (ws, request) => {
        const url = new URL(
            request.url,
            `http://${request.headers.host}`
        );

        const matchId = url.searchParams.get("matchId") || "demo";

        const requestedSince = Number(
            url.searchParams.get("since") || 0
        );

        const since = Number.isSafeInteger(requestedSince) &&
            requestedSince > 0
            ? requestedSince
            : 0;

        const chatOnly = url.searchParams.get("events") === "chat";

        ws.matchId = matchId;
        ws.chatOnly = chatOnly;
        ws.ready = false;
        ws.pendingEvents = [];

        try {
            let lastSent = since;

            // Replay all missed balls before sending new live balls.
            if (!chatOnly) {
                const missedBalls = await Ball.find({
                    matchId,
                    seq: { $gt: since }
                })
                    .sort({ seq: 1 })
                    .lean();

                if (ws.readyState !== WebSocket.OPEN) return;

                for (const ball of missedBalls) {
                    sendJson(ws, {
                        type: "ball",
                        ...ball
                    });

                    lastSent = Math.max(lastSent, ball.seq);
                }
            }

            if (ws.readyState !== WebSocket.OPEN) return;

            // Collect events that arrived during history replay.
            ws.ready = true;

            const pending = ws.pendingEvents.splice(0);

            // Send pending balls in sequence order.
            const pendingBalls = pending
                .filter(event => event.type === "ball")
                .sort((a, b) => a.seq - b.seq);

            for (const event of pendingBalls) {
                if (chatOnly || event.seq <= lastSent) continue;

                sendJson(ws, event);
                lastSent = event.seq;
            }

            // Then send pending chat/commentary events.
            for (const event of pending) {
                if (event.type === "ball") continue;

                sendJson(ws, event);
            }

            console.log(`Fan connected to match ${matchId}`);
        } catch (error) {
            console.error(
                "WebSocket replay error:",
                error.message
            );

            ws.close();
        }
    });

    console.log("WebSocket server initialized!");
}

function broadcastBall(ball) {
    if (!wss) return;

    const event = {
        type: "ball",
        ...ball
    };

    wss.clients.forEach(client => {
        if (
            client.matchId === String(ball.matchId) &&
            !client.chatOnly
        ) {
            sendOrQueue(client, event);
        }
    });
}

function broadcastChat(message) {
    if (!wss) return;

    const event = {
        type: "chat",
        message
    };

    wss.clients.forEach(client => {
        if (client.matchId === String(message.matchId)) {
            sendOrQueue(client, event);
        }
    });
}

function broadcastCommentary(update) {
    if (!wss) return;

    const event = {
        type: "commentary",
        seq: update.seq,
        commentary: update.commentary
    };

    wss.clients.forEach(client => {
        if (
            client.matchId === String(update.matchId) &&
            !client.chatOnly
        ) {
            sendOrQueue(client, event);
        }
    });
}

module.exports = {
    initializeWebSocket,
    broadcastBall,
    broadcastChat,
    broadcastCommentary
};
