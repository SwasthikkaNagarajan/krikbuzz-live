
import { useState } from "react";
import API from "../services/api";
import "./AskMatch.css";

function AskMatch({ matchId = "demo" }) {
    const [question, setQuestion] = useState("");
    const [answer, setAnswer] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function askQuestion(event) {
        event.preventDefault();

        if (!question.trim() || loading) return;

        setLoading(true);
        setError("");
        setAnswer("");

        try {
            const response = await API.post(
                `/matches/${matchId}/ask`,
                { question: question.trim() }
            );

            setAnswer(response.data.answer);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to get an answer. Please try again."
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="ask-match">
            <h2>🤖 Ask the Match</h2>

            <form onSubmit={askQuestion}>
                <input
                    value={question}
                    onChange={event => setQuestion(event.target.value)}
                    placeholder="What is the current score?"
                    maxLength={300}
                    aria-label="Ask a question about the match"
                />

                <button
                    type="submit"
                    disabled={loading || !question.trim()}
                >
                    {loading ? "Thinking..." : "Ask"}
                </button>
            </form>

            {error && (
                <p className="ask-error" role="alert">
                    {error}
                </p>
            )}

            {answer && (
                <div className="ask-answer" aria-live="polite">
                    <strong>Match Assistant:</strong>
                    <p>{answer}</p>
                </div>
            )}
        </section>
    );
}

export default AskMatch;
