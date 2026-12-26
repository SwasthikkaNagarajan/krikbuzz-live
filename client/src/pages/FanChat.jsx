
import { useEffect, useRef, useState } from "react";
import API from "../services/api";
import "./FanChat.css";

const WS_BASE = import.meta.env.VITE_WS_URL || "ws://localhost:5000";

function FanChat({ matchId = "demo" }) {
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState("");
    const [status, setStatus] = useState("Connecting...");
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);

    const bottomRef = useRef(null);

    useEffect(() => {
        let socket;
        let retryTimer;
        let stopped = false;

        const loadMessages = async () => {
            try {
                const response = await API.get(
                    `/matches/${matchId}/chat`
                );

                if (!stopped) {
                    setMessages(response.data.messages || []);
                }
            } catch (err) {
                console.error("Chat history error:", err);
            }
        };

        const connect = () => {
            if (stopped) return;

            socket = new WebSocket(
                `${WS_BASE}/ws?matchId=${matchId}&since=0&events=chat`
            );

            socket.onopen = () => {
                setStatus("Connected");
            };

            socket.onmessage = event => {
                try {
                    const data = JSON.parse(event.data);

                    if (data.type === "chat" && data.message) {
                        setMessages(previous => {
                            if (previous.some(
                                item => item._id === data.message._id
                            )) {
                                return previous;
                            }

                            return [...previous, data.message].slice(-100);
                        });
                    }
                } catch (err) {
                    console.error("Invalid chat event:", err);
                }
            };

            socket.onerror = () => {
                setStatus("Connection error");
            };

            socket.onclose = () => {
                if (!stopped) {
                    setStatus("Reconnecting...");
                    retryTimer = setTimeout(connect, 3000);
                }
            };
        };

        loadMessages();
        connect();

        return () => {
            stopped = true;
            clearTimeout(retryTimer);

            if (socket) {
                socket.close();
            }
        };
    }, [matchId]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({
            behavior: "smooth"
        });
    }, [messages]);

    const sendMessage = async event => {
        event.preventDefault();

        const cleanText = text.trim();

        if (!cleanText || sending) return;

        const token = localStorage.getItem("token");

        if (!token) {
            setError("Please login to send a message.");
            return;
        }

        setSending(true);
        setError("");

        try {
            const response = await API.post(
                `/matches/${matchId}/chat`,
                { text: cleanText },
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const newMessage = response.data.data;

            setMessages(previous => {
                if (previous.some(item => item._id === newMessage._id)) {
                    return previous;
                }

                return [...previous, newMessage].slice(-100);
            });

            setText("");

        } catch (err) {
            const response = err.response;

            if (response?.status === 422) {
                setError("Your message was blocked by AI moderation.");
            } else if (response?.status === 429) {
                setError("Too many messages. Please wait a few seconds.");
            } else if (response?.status === 503) {
                setError("AI moderation is unavailable. Try again later.");
            } else if (response?.status === 401) {
                setError("Please login again.");
            } else {
                setError(
                    response?.data?.message || "Unable to send message."
                );
            }
        } finally {
            setSending(false);
        }
    };

    return (
        <section className="fan-chat">
            <div className="chat-heading">
                <h2>💬 Fan Chat</h2>
                <span>{status}</span>
            </div>

            <div
                className="chat-messages"
                aria-live="polite"
                aria-label="Live fan messages"
            >
                {messages.length === 0 ? (
                    <p className="chat-empty">
                        No messages yet. Start the conversation!
                    </p>
                ) : (
                    messages.map(message => (
                        <div className="chat-message" key={message._id}>
                            <strong>{message.userName}</strong>
                            <p>{message.text}</p>
                            <small>
                                {new Date(message.createdAt).toLocaleTimeString()}
                            </small>
                        </div>
                    ))
                )}

                <div ref={bottomRef} />
            </div>

            {error && (
                <p className="chat-error" role="alert">
                    {error}
                </p>
            )}

            <form className="chat-form" onSubmit={sendMessage}>
                <input
                    value={text}
                    onChange={event => setText(event.target.value)}
                    placeholder="Send a cricket message..."
                    maxLength={500}
                    aria-label="Your chat message"
                />

                <button
                    type="submit"
                    disabled={sending || !text.trim()}
                >
                    {sending ? "Sending..." : "Send"}
                </button>
            </form>

            <small className="chat-hint">
                Maximum 5 messages every 10 seconds. Messages are AI moderated.
            </small>
        </section>
    );
}

export default FanChat;
