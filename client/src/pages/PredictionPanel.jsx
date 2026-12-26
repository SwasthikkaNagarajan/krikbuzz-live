
import { useCallback, useEffect, useState } from "react";
import API from "../services/api";
import "./PredictionPanel.css";

const MATCH_ID = "demo";

function getMatches(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.value)) return data.value;
    return [];
}

function PredictionPanel() {
    const [match, setMatch] = useState(null);
    const [nextOver, setNextOver] = useState(null);
    const [myPredictions, setMyPredictions] = useState([]);
    const [leaderboard, setLeaderboard] = useState([]);

    const [bucket, setBucket] = useState("6-10");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const loadData = useCallback(async () => {
        try {
            const [matchResponse, ballResponse, boardResponse] =
                await Promise.all([
                    API.get("/matches"),
                    API.get(`/matches/${MATCH_ID}/balls?since=0`),
                    API.get(`/matches/${MATCH_ID}/leaderboard`)
                ]);

            const currentMatch = getMatches(
                matchResponse.data
            ).find(item => item._id === MATCH_ID);

            if (!currentMatch) {
                throw new Error("Demo match not found");
            }

            const allBalls = ballResponse.data.balls || [];

            const currentCycle = Number(currentMatch.cycle || 1);
            const currentInnings = Number(
                currentMatch.currentInnings || 1
            );

            const currentOver = Math.floor(
                Number(currentMatch.legalBalls || 0) / 6
            );

            const currentOverStarted = allBalls.some(ball =>
                Number(ball.cycle || 1) === currentCycle &&
                Number(ball.innings || 1) === currentInnings &&
                Number(ball.over) === currentOver
            );

            const upcomingOver = currentOverStarted
                ? currentOver + 1
                : currentOver;

            setMatch(currentMatch);
            setNextOver(upcomingOver);

            const token = localStorage.getItem("token");

            if (token) {
                try {
                    const myResponse = await API.get(
                        `/matches/${MATCH_ID}/predictions/me`,
                        {
                            headers: {
                                Authorization: `Bearer ${token}`
                            }
                        }
                    );

                    setMyPredictions(
                        myResponse.data.predictions || []
                    );
                } catch (myError) {
                    console.error(
                        "My predictions could not load:",
                        myError.message
                    );

                    setMyPredictions([]);
                }
            } else {
                setMyPredictions([]);
            }

            setLeaderboard(
                boardResponse.data.leaderboard || []
            );

            setError("");

        } catch (err) {
            console.error("Prediction panel error:", err);

            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to load predictions"
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();

        const timer = setInterval(loadData, 10000);

        return () => clearInterval(timer);
    }, [loadData]);

    const existingPrediction = myPredictions.find(
        prediction =>
            Number(prediction.over) === Number(nextOver)
    );

    const token = localStorage.getItem("token");

    const maxOvers = Number(match?.maxOvers || 20);

    const canPredict = Boolean(
        match &&
        token &&
        match.status === "Live" &&
        Number(match.wickets) < 10 &&
        Number(match.legalBalls) < maxOvers * 6 &&
        nextOver !== null &&
        nextOver < maxOvers &&
        !existingPrediction
    );

    async function submitPrediction(event) {
        event.preventDefault();

        if (!token) {
            setError("Please login before submitting a prediction.");
            return;
        }

        if (!match || nextOver === null) return;

        setSending(true);
        setError("");
        setMessage("");

        try {
            const response = await API.post(
                `/matches/${MATCH_ID}/predictions`,
                {
                    innings: Number(match.currentInnings || 1),
                    over: Number(nextOver),
                    bucket
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setMessage(response.data.message);
            await loadData();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to submit prediction"
            );

            // Refresh in case the simulator advanced the over.
            await loadData();

        } finally {
            setSending(false);
        }
    }

    if (loading) {
        return (
            <section className="prediction-panel">
                Loading predictions...
            </section>
        );
    }

    return (
        <section className="prediction-panel">
            <h2>🏏 Over Predictions</h2>

            {match && (
                <p className="prediction-match-info">
                    {match.team1} vs {match.team2}
                    {" · "}
                    Innings {match.currentInnings}
                </p>
            )}

            {nextOver !== null && (
                <div className="prediction-card">
                    <h3>
                        Predict runs for Over {nextOver + 1}
                    </h3>

                    {existingPrediction ? (
                        <div className="prediction-success">
                            <strong>Your prediction is locked.</strong>
                            <p>
                                Selected bucket: {existingPrediction.bucket}
                            </p>
                        </div>
                    ) : canPredict ? (
                        <form onSubmit={submitPrediction}>
                            <label htmlFor="prediction-bucket">
                                Expected runs
                            </label>

                            <select
                                id="prediction-bucket"
                                value={bucket}
                                onChange={event =>
                                    setBucket(event.target.value)
                                }
                            >
                                <option value="0-5">0–5 runs</option>
                                <option value="6-10">6–10 runs</option>
                                <option value="11+">11+ runs</option>
                            </select>

                            <button
                                type="submit"
                                disabled={sending}
                            >
                                {sending
                                    ? "Submitting..."
                                    : "Submit Prediction"}
                            </button>
                        </form>
                    ) : (
                        <p className="prediction-muted">
                            Prediction is currently unavailable.
                            Login or wait for the next over.
                        </p>
                    )}
                </div>
            )}

            {message && (
                <p className="prediction-message" role="status">
                    {message}
                </p>
            )}

            {error && (
                <p className="prediction-error" role="alert">
                    {error}
                </p>
            )}

            <div className="leaderboard-section">
                <h3>🏆 Live Leaderboard</h3>

                {leaderboard.length === 0 ? (
                    <p className="prediction-muted">
                        No completed predictions yet.
                    </p>
                ) : (
                    <div className="leaderboard-table-wrap">
                        <table className="leaderboard-table">
                            <thead>
                                <tr>
                                    <th>Rank</th>
                                    <th>Fan</th>
                                    <th>Points</th>
                                    <th>Predictions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {leaderboard.map(item => (
                                    <tr key={item.userId}>
                                        <td>{item.rank}</td>
                                        <td>{item.name}</td>
                                        <td>{item.points}</td>
                                        <td>{item.predictions}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <p className="prediction-hint">
                Exact bucket: 10 points · Adjacent bucket: 3 points.
                Points are awarded after the over is completed.
            </p>
        </section>
    );
}

export default PredictionPanel;
