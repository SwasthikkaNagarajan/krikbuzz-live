
const express = require("express");
const router = express.Router();

const ChatMessage = require("../models/ChatMessage");
const User = require("../models/user");
const { protect } = require("../middleware/authMiddleware");
const { moderateMessage } = require("../services/aiModeration");
const { broadcastChat } = require("../websocket/websocketServer");

const messageTimes = new Map();

function checkRateLimit(userId, matchId) {
    const key = `${userId}:${matchId}`;
    const now = Date.now();

    const previous = (messageTimes.get(key) || [])
        .filter(time => now - time < 10000);

    if (previous.length >= 5) {
        const retryAfter = Math.ceil(
            (10000 - (now - previous[0])) / 1000
        );

        messageTimes.set(key, previous);

        return { allowed: false, retryAfter };
    }

    previous.push(now);
    messageTimes.set(key, previous);

    return { allowed: true };
}

// Get recent chat messages
router.get("/:id/chat", async (req, res) => {
    try {
        const messages = await ChatMessage.find({
            matchId: req.params.id
        })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();

        res.json({
            messages: messages.reverse()
        });
    } catch (error) {
        console.error("Chat history error:", error.message);

        res.status(500).json({
            message: "Unable to load chat"
        });
    }
});

// Send chat message
router.post("/:id/chat", protect, async (req, res) => {
    try {
        const text = typeof req.body.text === "string"
            ? req.body.text.trim()
            : "";

        if (!text || text.length > 500) {
            return res.status(400).json({
                message: "Message must contain 1 to 500 characters"
            });
        }

        const rate = checkRateLimit(req.user.id, req.params.id);

        if (!rate.allowed) {
            res.set("Retry-After", String(rate.retryAfter));

            return res.status(429).json({
                message: "Chat rate limit exceeded. Try again shortly."
            });
        }

        const user = await User.findById(req.user.id).select("name");

        if (!user) {
            return res.status(401).json({
                message: "User not found"
            });
        }

        let moderation;

        try {
            moderation = await moderateMessage(text);
        } catch (error) {
            console.error("AI moderation unavailable:", error.message);

            return res.status(503).json({
                message: "AI moderation is temporarily unavailable"
            });
        }

        if (!moderation.allowed) {
            return res.status(422).json({
                message: "Message blocked by AI moderation",
                reason: moderation.reason || "Inappropriate content"
            });
        }

        const message = await ChatMessage.create({
            matchId: req.params.id,
            userId: user._id,
            userName: user.name,
            text,
            moderated: true
        });

        const savedMessage = message.toObject();

        // Broadcast to connected fans.
        broadcastChat(savedMessage);

        return res.status(201).json({
            message: "Chat message sent",
            data: savedMessage
        });

    } catch (error) {
        console.error("Chat error:", error.message);

        res.status(500).json({
            message: "Unable to send chat message"
        });
    }
});

module.exports = router;
