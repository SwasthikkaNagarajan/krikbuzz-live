
const WebSocket = require("ws");

const ws = new WebSocket(
    "ws://localhost:5000/ws?matchId=demo&since=0"
);

ws.on("open", () => {
    console.log("WebSocket connected!");
});

ws.on("message", (data) => {
    const ball = JSON.parse(data.toString());

    console.log(
        "Received ball:",
        ball.seq,
        "Runs:",
        ball.runs
    );
});

ws.on("error", (error) => {
    console.log("WebSocket error:", error.message);
});
