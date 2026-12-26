
import { useEffect, useRef, useState } from "react";

import API from "../services/api";
import FanChat from "./FanChat";
import AskMatch from "./AskMatch";
import PredictionPanel from "./PredictionPanel";

const WS_BASE = (
    import.meta.env.VITE_WS_URL || "ws://localhost:5000"
).replace(/\/$/, "");

function formatOvers(legalBalls) {
    return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function calculateCurrentScore(match, allBalls) {
    const currentBalls = allBalls.filter(ball =>
        Number(ball.cycle || 1) === Number(match.cycle || 1) &&
        Number(ball.innings || 1) === Number(match.currentInnings || 1)
    );

    if (!currentBalls.length) return match;

    const runs = currentBalls.reduce(
        (sum, ball) => sum + Number(ball.runs || 0), 0
    );

    const wickets = currentBalls.reduce(
        (sum, ball) => sum + Number(ball.wickets || 0), 0
    );

    const extras = currentBalls.reduce(
        (sum, ball) => sum + Number(ball.extras || 0), 0
    );

    const legalBalls = currentBalls.filter(
        ball => ball.isLegal !== false
    ).length;

    return {
        ...match,
        runs,
        wickets,
        extras,
        legalBalls,
        overs: formatOvers(legalBalls)
    };
}

function LiveMatch() {
    const [match, setMatch] = useState(null);
    const [balls, setBalls] = useState([]);
    const [status, setStatus] = useState("Connecting...");
    const [error, setError] = useState("");

    const lastSeqRef = useRef(0);

    useEffect(() => {
        let socket;
        let reconnectTimer;
        let cancelled = false;
        let attempts = 0;

        function handleBall(ball) {
            const seq = Number(ball.seq);

            if (!Number.isSafeInteger(seq)) return;
            if (seq <= lastSeqRef.current) return;

            lastSeqRef.current = seq;

            setBalls(previous => {
                if (previous.some(item => item.seq === seq)) {
                    return previous;
                }

                return [...previous, ball].slice(-200);
            });

            setMatch(previous => {
                if (!previous) return previous;

                const cycle = Number(ball.cycle || 1);
                const innings = Number(ball.innings || 1);

                const sameCycle =
                    cycle === Number(previous.cycle || 1);

                const sameInnings =
                    sameCycle &&
                    innings === Number(previous.currentInnings || 1);

                const legalBalls =
                    (sameInnings ? Number(previous.legalBalls || 0) : 0) +
                    (ball.isLegal === false ? 0 : 1);

                return {
                    ...previous,
                    cycle,
                    currentInnings: innings,
                    runs:
                        (sameInnings ? previous.runs : 0) +
                        Number(ball.runs || 0),
                    wickets:
                        (sameInnings ? previous.wickets : 0) +
                        Number(ball.wickets || 0),
                    extras:
                        (sameInnings ? previous.extras : 0) +
                        Number(ball.extras || 0),
                    legalBalls,
                    overs: formatOvers(legalBalls),
                    status: "Live"
                };
            });
        }

        function handleCommentary(update) {
            setBalls(previous =>
                previous.map(ball =>
                    Number(ball.seq) === Number(update.seq)
                        ? { ...ball, commentary: update.commentary }
                        : ball
                )
            );
        }

        function connect() {
            if (cancelled) return;

            setStatus("Connecting...");

            socket = new WebSocket(
                `${WS_BASE}/ws?matchId=demo&since=${lastSeqRef.current}`
            );

            socket.onopen = () => {
                attempts = 0;
                setStatus("Live");
            };

            socket.onmessage = event => {
                try {
                    const data = JSON.parse(event.data);

                    if (data.type === "ball") {
                        handleBall(data);
                    } else if (data.type === "commentary") {
                        handleCommentary(data);
                    }
                } catch (err) {
                    console.error("WebSocket message error:", err);
                }
            };

            socket.onerror = () => {
                setStatus("Connection error");
            };

            socket.onclose = () => {
                if (cancelled) return;

                setStatus("Reconnecting...");
                attempts += 1;

                reconnectTimer = setTimeout(
                    connect,
                    Math.min(1000 * 2 ** attempts, 10000)
                );
            };
        }

        async function loadMatch() {
            try {
                const [matchResponse, ballResponse] =
                    await Promise.all([
                        API.get("/matches"),
                        API.get("/matches/demo/balls?since=0")
                    ]);

                if (cancelled) return;

                const matches = Array.isArray(matchResponse.data)
                    ? matchResponse.data
                    : matchResponse.data.value || [];

                const currentMatch = matches.find(
                    item => item._id === "demo"
                );

                if (!currentMatch) {
                    throw new Error("Demo match not found");
                }

                const allBalls = ballResponse.data.balls || [];

                const latestSeq = allBalls.reduce(
                    (max, ball) => Math.max(max, Number(ball.seq || 0)),
                    0
                );

                lastSeqRef.current = latestSeq;

                setBalls(allBalls.slice(-200));

                setMatch(
                    calculateCurrentScore(currentMatch, allBalls)
                );

                connect();

            } catch (err) {
                console.error("Match loading error:", err);
                setError("Unable to load live match.");
                setStatus("Disconnected");
            }
        }

        loadMatch();

        return () => {
            cancelled = true;
            clearTimeout(reconnectTimer);

            if (socket) {
                socket.onclose = null;
                socket.close();
            }
        };
    }, []);

    const runRate = match?.legalBalls > 0
        ? (match.runs / (match.legalBalls / 6)).toFixed(2)
        : "0.00";

    return (
        <main className="live-match">
            <header>
                <h1>🏏 Krikbuzz Live</h1>
                <p>Connection: <strong>{status}</strong></p>
            </header>

            {error && <p role="alert">{error}</p>}

            {match ? (
                <section className="scoreboard">
                    <h2>{match.team1} vs {match.team2}</h2>
                    <h1>{match.runs}/{match.wickets}</h1>
                    <p>Overs: {match.overs}</p>
                    <p>Run Rate: {runRate}</p>
                    <p>Innings: {match.currentInnings}</p>
                    <p>Status: {match.status}</p>

                    {match.target != null &&
                        match.currentInnings === 2 && (
                            <p>Target: {match.target}</p>
                        )}
                </section>
            ) : (
                <p>Loading match...</p>
            )}

            <PredictionPanel />

            <section className="ball-commentary">
                <h2>Ball-by-Ball Commentary</h2>

                {[...balls].slice(-50).reverse().map(ball => (
                    <article
                        key={`${ball.cycle}-${ball.seq}`}
                        className="commentary-item"
                    >
                        {/* Stored over is zero-based. Do not add 1. */}
                        <strong>
                            {ball.over}.{ball.ballInOver}
                        </strong>

                        <span>
                            {ball.commentary ||
                                `${ball.runs || 0} run(s) scored`}
                        </span>
                    </article>
                ))}
            </section>

            <AskMatch matchId="demo" />

            <FanChat matchId="demo" />
        </main>
    );
}

export default LiveMatch;
