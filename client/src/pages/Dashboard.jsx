
import { useEffect, useState } from "react";
import API from "../services/api";

function Dashboard() {
    const [matches, setMatches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchMatches = async () => {
            try {
                const response = await API.get("/matches");
                setMatches(response.data);
            } catch (err) {
                setError("Unable to load matches. Please try again.");
            } finally {
                setLoading(false);
            }
        };

        fetchMatches();
    }, []);

    const user = JSON.parse(localStorage.getItem("user") || "null");

    return (
        <div className="dashboard">
            <h1>Welcome to Krikbuzz Live 🏏</h1>

            <p>
                Hello, {user?.name || "Fan"}!
            </p>

            <h2>Live Matches</h2>

            {loading && <p>Loading matches...</p>}

            {error && <p>{error}</p>}

            {!loading && !error && matches.length === 0 && (
                <p>No matches available yet.</p>
            )}

            <div className="match-list">
                {matches.map((match) => (
                    <div className="match-card" key={match._id || match.id}>
                        <h3>{match.name || "Cricket Match"}</h3>
                        <p>{match.status || "Live"}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default Dashboard;
