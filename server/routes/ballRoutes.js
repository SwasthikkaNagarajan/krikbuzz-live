
const express = require("express");
const Ball = require("../models/Ball");

const router = express.Router();

// Get all balls after a particular sequence number
router.get("/:id/balls", async (req, res) => {
    try {
        const since = Number(req.query.since || 0);

        const balls = await Ball.find({
            matchId: req.params.id,
            seq: { $gt: since }
        }).sort({ seq: 1 });

        res.json({ balls });

    } catch (error) {
        console.error("Ball API error:", error.message);

        res.status(500).json({
            message: "Unable to fetch balls"
        });
    }
});

module.exports = router;
