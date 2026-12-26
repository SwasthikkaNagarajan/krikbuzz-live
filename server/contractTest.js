
const WebSocket = require("ws");

const BASE_URL = process.env.API_URL || "http://localhost:5000";
const WS_URL = process.env.WS_URL || "ws://localhost:5000";

const results = [];

async function test(name, callback) {
    try {
        await callback();
        results.push({ name, status: "PASS" });
        console.log("PASS:", name);
    } catch (error) {
        results.push({
            name,
            status: "FAIL",
            error: error.message
        });

        console.log("FAIL:", name, "-", error.message);
    }
}

async function getJson(path, options = {}) {
    const response = await fetch(`${BASE_URL}${path}`, options);

    const text = await response.text();

    let data = {};

    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        throw new Error("Invalid JSON response");
    }

    return { response, data };
}

async function main() {
    console.log("\nKRIKBUZZ LIVE API CONTRACT TESTS\n");

    let latestSeq = 0;
    let demoMatch = null;

    // 1. Health endpoint
    await test("GET /api/health", async () => {
        const { response, data } = await getJson("/api/health");

        if (!response.ok || data.status !== "ok") {
            throw new Error("Health endpoint failed");
        }
    });

    // 2. Matches API
    await test("GET /api/matches", async () => {
        const { response, data } = await getJson("/api/matches");

        if (!response.ok) {
            throw new Error("Matches request failed");
        }

        const matches = Array.isArray(data)
            ? data
            : data.value || [];

        demoMatch = matches.find(item => item._id === "demo");

        if (!demoMatch) {
            throw new Error("Demo match not found");
        }
    });

    // 3. Balls API and sequence ordering
    await test("GET /api/matches/demo/balls?since=0", async () => {
        const { response, data } = await getJson(
            "/api/matches/demo/balls?since=0"
        );

        if (!response.ok || !Array.isArray(data.balls)) {
            throw new Error("Invalid balls response");
        }

        let previousSeq = 0;

        for (const ball of data.balls) {
            const seq = Number(ball.seq);

            if (!Number.isSafeInteger(seq) || seq <= previousSeq) {
                throw new Error("Ball sequence is not increasing");
            }

            previousSeq = seq;
        }

        latestSeq = previousSeq;
    });

    // 4. Ball since-filter contract
    await test("Ball API since sequence filter", async () => {
        const { response, data } = await getJson(
            `/api/matches/demo/balls?since=${latestSeq}`
        );

        if (!response.ok || !Array.isArray(data.balls)) {
            throw new Error("Invalid since response");
        }

        for (const ball of data.balls) {
            if (Number(ball.seq) <= latestSeq) {
                throw new Error("Returned an old ball");
            }
        }
    });

    // 5. Leaderboard
    await test("GET /api/matches/demo/leaderboard", async () => {
        const { response, data } = await getJson(
            "/api/matches/demo/leaderboard"
        );

        if (
            !response.ok ||
            !Array.isArray(data.leaderboard)
        ) {
            throw new Error("Invalid leaderboard response");
        }
    });

    // 6. Chat history
    await test("GET /api/matches/demo/chat", async () => {
        const { response, data } = await getJson(
            "/api/matches/demo/chat"
        );

        if (
            !response.ok ||
            !Array.isArray(data.messages)
        ) {
            throw new Error("Invalid chat response");
        }
    });

    // 7. Ask Match
    await test("POST /api/matches/demo/ask", async () => {
        const { response, data } = await getJson(
            "/api/matches/demo/ask",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    question: "What is the current score?"
                })
            }
        );

        if (
            !response.ok ||
            typeof data.answer !== "string" ||
            !data.answer.trim()
        ) {
            throw new Error("Invalid Ask Match response");
        }
    });

    // 8. Prediction requires authentication
    await test("Prediction API requires authentication", async () => {
        const { response } = await getJson(
            "/api/matches/demo/predictions",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    innings: 1,
                    over: 0,
                    bucket: "6-10"
                })
            }
        );

        if (response.status !== 401) {
            throw new Error(
                `Expected 401, received ${response.status}`
            );
        }
    });

    // 9. Chat requires authentication
    await test("Chat API requires authentication", async () => {
        const { response } = await getJson(
            "/api/matches/demo/chat",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    text: "Contract test message"
                })
            }
        );

        if (response.status !== 401) {
            throw new Error(
                `Expected 401, received ${response.status}`
            );
        }
    });

    // 10. WebSocket live event
    await test("WebSocket receives next live ball", async () => {
        if (!latestSeq) {
            throw new Error("No existing ball sequence found");
        }

        await new Promise((resolve, reject) => {
            const socket = new WebSocket(
                `${WS_URL}/ws?matchId=demo&since=${latestSeq}`
            );

            const timeout = setTimeout(() => {
                socket.close();
                reject(new Error("No new ball received within 10 seconds"));
            }, 10000);

            socket.on("message", raw => {
                try {
                    const event = JSON.parse(raw.toString());

                    if (
                        event.type === "ball" &&
                        Number(event.seq) > latestSeq
                    ) {
                        clearTimeout(timeout);
                        socket.close();
                        resolve();
                    }
                } catch {
                    // Ignore invalid messages.
                }
            });

            socket.on("error", error => {
                clearTimeout(timeout);
                reject(error);
            });
        });
    });

    console.log("\n========== CONTRACT TEST SUMMARY ==========");

    const passed = results.filter(
        result => result.status === "PASS"
    ).length;

    const failed = results.length - passed;

    console.log("Total:", results.length);
    console.log("Passed:", passed);
    console.log("Failed:", failed);

    console.log("============================================");

    if (failed > 0) {
        process.exitCode = 1;
    } else {
        console.log("ALL CONTRACT TESTS PASSED!");
    }
}

main().catch(error => {
    console.error("Contract test error:", error);
    process.exitCode = 1;
});
