
const WebSocket = require("ws");

const API_URL = process.env.API_URL || "http://localhost:5000";
const WS_URL = process.env.WS_URL || "ws://localhost:5000";

const CLIENT_COUNT = 50;
const TEST_DURATION = 20000;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const clients = [];
const latencySamples = [];
const allSequences = new Set();

let connectionFailures = 0;
let duplicateMessages = 0;
let reconnectReplayPassed = false;

async function getLatestSequence() {
    const response = await fetch(
        `${API_URL}/api/matches/demo/balls?since=0`
    );

    if (!response.ok) {
        throw new Error("Unable to fetch initial ball history");
    }

    const data = await response.json();

    const balls = data.balls || [];

    return balls.reduce(
        (max, ball) => Math.max(max, Number(ball.seq || 0)),
        0
    );
}

function createClient(id, since = 0) {
    return new Promise((resolve, reject) => {
        const received = new Set();
        const messageOrder = [];

        const client = {
            id,
            received,
            messageOrder,
            socket: null,
            lastSeq: since,
            connected: false
        };

        const socket = new WebSocket(
            `${WS_URL}/ws?matchId=demo&since=${since}`
        );

        client.socket = socket;

        const timeout = setTimeout(() => {
            if (!client.connected) {
                socket.terminate();
                reject(new Error(`Client ${id} connection timeout`));
            }
        }, 10000);

        socket.on("open", () => {
            clearTimeout(timeout);
            client.connected = true;
            resolve(client);
        });

        socket.on("message", raw => {
            try {
                const event = JSON.parse(raw.toString());

                if (event.type !== "ball") return;

                const seq = Number(event.seq);

                if (!Number.isSafeInteger(seq)) return;

                if (received.has(seq)) {
                    duplicateMessages++;
                    return;
                }

                received.add(seq);
                messageOrder.push(seq);
                allSequences.add(seq);

                client.lastSeq = Math.max(client.lastSeq, seq);

                if (event.createdAt) {
                    const createdAt = new Date(event.createdAt).getTime();

                    const latency = Date.now() - createdAt;

                    if (Number.isFinite(latency) && latency >= 0) {
                        latencySamples.push(latency);
                    }
                }

            } catch (error) {
                console.error("Invalid message:", error.message);
            }
        });

        socket.on("error", error => {
            if (!client.connected) {
                clearTimeout(timeout);
                connectionFailures++;
                reject(error);
            }
        });
    });
}

function percentile(values, percent) {
    if (!values.length) return null;

    const sorted = [...values].sort((a, b) => a - b);

    const index = Math.ceil(percent / 100 * sorted.length) - 1;

    return sorted[Math.max(0, index)];
}

async function main() {
    console.log("================================");
    console.log("KRIKBUZZ LIVE - REALTIME LOAD TEST");
    console.log("================================");

    console.log(`Creating ${CLIENT_COUNT} WebSocket clients...`);

    const initialSeq = await getLatestSequence();

    console.log("Starting sequence:", initialSeq);

    const results = await Promise.allSettled(
        Array.from(
            { length: CLIENT_COUNT },
            (_, index) => createClient(index + 1, initialSeq)
        )
    );

    const connectedClients = results
        .filter(result => result.status === "fulfilled")
        .map(result => result.value);

    connectionFailures += CLIENT_COUNT - connectedClients.length;

    console.log(
        `Connected clients: ${connectedClients.length}/${CLIENT_COUNT}`
    );

    if (connectedClients.length !== CLIENT_COUNT) {
        throw new Error("Not all 50 clients connected successfully");
    }

    // Disconnect client 1 temporarily.
    console.log("Testing reconnect replay...");

    const reconnectClient = connectedClients[0];

    await sleep(6000);

    const lastReceivedBeforeDisconnect = reconnectClient.lastSeq;

    reconnectClient.socket.close();

    await sleep(6000);

    const previousSet = new Set(reconnectClient.received);

    // Reconnect using the last received sequence.
    const replacement = await createClient(
        reconnectClient.id,
        lastReceivedBeforeDisconnect
    );

    // Preserve the original client's received history.
    for (const seq of previousSet) {
        replacement.received.add(seq);
    }

    connectedClients[0] = replacement;

    console.log("Reconnect completed.");

    await sleep(
        Math.max(0, TEST_DURATION - 12000)
    );

    // Determine all ball sequences observed by any client.
    const expectedSequences = [...allSequences].sort(
        (a, b) => a - b
    );

    console.log("\n========== TEST RESULTS ==========");

    console.log("Connected clients:", connectedClients.length);
    console.log("Connection failures:", connectionFailures);
    console.log("Unique balls observed:", expectedSequences.length);
    console.log("Duplicate messages:", duplicateMessages);

    let totalMissing = 0;

    for (const client of connectedClients) {
        const missing = expectedSequences.filter(
            seq => !client.received.has(seq)
        );

        totalMissing += missing.length;

        if (missing.length) {
            console.log(
                `Client ${client.id} missing:`,
                missing
            );
        }
    }

    console.log("Missing deliveries:", totalMissing);

    const p95 = percentile(latencySamples, 95);
    const max = latencySamples.length
        ? Math.max(...latencySamples)
        : null;

    console.log("P95 delivery latency:", p95, "ms");
    console.log("Maximum observed latency:", max, "ms");

    const reconnectMissing = expectedSequences.filter(
        seq => !connectedClients[0].received.has(seq)
    );

    reconnectReplayPassed = reconnectMissing.length === 0;

    console.log(
        "Reconnect replay:",
        reconnectReplayPassed ? "PASSED" : "FAILED"
    );

    console.log(
        "50-client delivery:",
        totalMissing === 0 ? "PASSED" : "FAILED"
    );

    console.log(
        "Latency under 1 second:",
        p95 !== null && p95 <= 1000 ? "PASSED" : "FAILED"
    );

    console.log("==================================");

    connectedClients.forEach(client => {
        if (client.socket.readyState === WebSocket.OPEN) {
            client.socket.close();
        }
    });

    const passed =
        connectedClients.length === CLIENT_COUNT &&
        totalMissing === 0 &&
        duplicateMessages === 0 &&
        reconnectReplayPassed &&
        p95 !== null &&
        p95 <= 1000;

    console.log(
        passed
            ? "OVERALL RESULT: PASSED"
            : "OVERALL RESULT: NEEDS IMPROVEMENT"
    );
}

main().catch(error => {
    console.error("Load test failed:", error.message);

    clients.forEach(client => {
        if (client.socket) client.socket.close();
    });

    process.exitCode = 1;
});
