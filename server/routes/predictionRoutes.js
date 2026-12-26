
const express = require("express");
const router = express.Router();

const Match = require("../models/Match");
const Ball = require("../models/Ball");
const Prediction = require("../models/Prediction");

const { protect } = require("../middleware/authMiddleware");

const BUCKETS = ["0-5", "6-10", "11+"];

function getBucket(runs) {
    if (runs <= 5) return "0-5";
    if (runs <= 10) return "6-10";
    return "11+";
}

async function getNextPredictionOver(matchId, match) {
    const currentOver = Math.floor(
        Number(match.legalBalls || 0) / 6
    );

    const started = await Ball.exists({
        matchId,
        cycle: match.cycle || 1,
        innings: match.currentInnings || 1,
        over: currentOver
    });

    return started ? currentOver + 1 : currentOver;
}

// GET: current user's predictions
router.get("/:id/predictions/me", protect, async (req, res) => {
    try {
        const match = await Match.findById(req.params.id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const predictions = await Prediction.find({
            matchId: req.params.id,
            cycle: match.cycle || 1,
            innings: match.currentInnings || 1,
            userId: req.user.id
        })
            .sort({ over: 1 })
            .lean();

        res.json({ predictions });
    } catch (error) {
        console.error("My predictions error:", error.message);

        res.status(500).json({
            message: "Unable to load your predictions"
        });
    }
});

// POST: submit a prediction
router.post("/:id/predictions", protect, async (req, res) => {
    try {
        const innings = Number(req.body.innings);
        const over = Number(req.body.over);
        const bucket = req.body.bucket;

        if (
            !Number.isInteger(innings) ||
            !Number.isInteger(over) ||
            over < 0 ||
            !BUCKETS.includes(bucket)
        ) {
            return res.status(400).json({
                message: "Invalid prediction details"
            });
        }

        const match = await Match.findById(req.params.id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const maxOvers = Number(match.maxOvers) || 20;

        if (
            match.status !== "Live" ||
            match.wickets >= 10 ||
            match.legalBalls >= maxOvers * 6 ||
            (
                match.currentInnings === 2 &&
                match.target !== null &&
                match.target !== undefined &&
                match.runs >= match.target
            )
        ) {
            return res.status(400).json({
                message: "Predictions are closed"
            });
        }

        if (innings !== Number(match.currentInnings || 1)) {
            return res.status(400).json({
                message: "Invalid innings"
            });
        }

        const nextOver = await getNextPredictionOver(
            req.params.id,
            match
        );

        if (over !== nextOver) {
            return res.status(409).json({
                message: "Prediction is only allowed for the next unstarted over",
                expectedOver: nextOver
            });
        }

        // Recheck that the over has not started.
        const started = await Ball.exists({
            matchId: req.params.id,
            cycle: match.cycle || 1,
            innings,
            over
        });

        if (started) {
            return res.status(409).json({
                message: "Prediction locked. The over has started."
            });
        }

        const prediction = await Prediction.create({
            matchId: req.params.id,
            cycle: match.cycle || 1,
            userId: req.user.id,
            innings,
            over,
            bucket,
            points: 0
        });

        res.status(201).json({
            message: "Prediction submitted successfully",
            prediction
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "You already predicted for this over"
            });
        }

        console.error("Prediction submit error:", error.message);

        res.status(500).json({
            message: "Unable to submit prediction"
        });
    }
});

// GET: leaderboard
router.get("/:id/leaderboard", async (req, res) => {
    try {
        const match = await Match.findById(req.params.id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const cycle = match.cycle || 1;

        const predictions = await Prediction.find({
            matchId: req.params.id,
            cycle
        }).populate("userId", "name");

        // Load this cycle's balls once instead of querying per prediction.
        const balls = await Ball.find({
            matchId: req.params.id,
            cycle
        })
            .select("innings over runs isLegal")
            .lean();

        const overGroups = new Map();

        for (const ball of balls) {
            const key = `${ball.innings}:${ball.over}`;

            if (!overGroups.has(key)) {
                overGroups.set(key, {
                    runs: 0,
                    legalBalls: 0
                });
            }

            const group = overGroups.get(key);

            group.runs += Number(ball.runs || 0);

            if (ball.isLegal !== false) {
                group.legalBalls += 1;
            }
        }

        const completedInnings = new Set(
            (match.inningsScores || [])
                .filter(item => item.completed)
                .map(item => Number(item.innings))
        );

        const scores = new Map();

        for (const prediction of predictions) {
            if (!prediction.userId) continue;

            const key = `${prediction.innings}:${prediction.over}`;
            const group = overGroups.get(key);

            if (!group) continue;

            const isCompleted =
                group.legalBalls >= 6 ||
                completedInnings.has(Number(prediction.innings));

            if (!isCompleted) continue;

            const actualBucket = getBucket(group.runs);
            const actualIndex = BUCKETS.indexOf(actualBucket);
            const predictedIndex = BUCKETS.indexOf(prediction.bucket);

            let points = 0;

            if (actualIndex === predictedIndex) {
                points = 10;
            } else if (
                Math.abs(actualIndex - predictedIndex) === 1
            ) {
                points = 3;
            }

            if (prediction.points !== points) {
                prediction.points = points;
                await prediction.save();
            }

            const userId = prediction.userId._id.toString();

            const current = scores.get(userId) || {
                userId,
                name: prediction.userId.name,
                points: 0,
                predictions: 0
            };

            current.points += points;
            current.predictions += 1;

            scores.set(userId, current);
        }

        const leaderboard = [...scores.values()]
            .sort((a, b) => b.points - a.points)
            .map((item, index) => ({
                rank: index + 1,
                ...item
            }));

        res.json({ leaderboard });

    } catch (error) {
        console.error("Leaderboard error:", error.message);

        res.status(500).json({
            message: "Unable to load leaderboard"
        });
    }
});

module.exports = router;
