
const express = require("express");
const router = express.Router();

const Match = require("../models/Match");
const Ball = require("../models/Ball");

const {
    answerMatchQuestion
} = require("../services/aiMatchService");

router.post("/:id/ask", async (req, res) => {
    try {
        const question = typeof req.body.question === "string"
            ? req.body.question.trim()
            : "";

        if (!question || question.length > 300) {
            return res.status(400).json({
                message: "Enter a question with up to 300 characters"
            });
        }

        const match = await Match.findById(req.params.id).lean();

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const innings = match.currentInnings || 1;
        const cycle = match.cycle || 1;

        const balls = await Ball.find({
            matchId: req.params.id,
            cycle,
            innings
        })
            .sort({ seq: -1 })
            .limit(120)
            .lean();

        const legalBalls = Number(match.legalBalls || 0);

        const runRate = legalBalls > 0
            ? Number((match.runs / (legalBalls / 6)).toFixed(2))
            : 0;

        const lastOver = Math.max(
            0,
            Math.floor((legalBalls - 1) / 6)
        );

        const lastOverBalls = balls.filter(
            ball => ball.over === lastOver
        );

        const lastOverRuns = lastOverBalls.reduce(
            (total, ball) => total + Number(ball.runs || 0),
            0
        );

        const batterScores = {};

        for (const ball of balls) {
            if (ball.batter && ball.batterRuns) {
                batterScores[ball.batter] =
                    (batterScores[ball.batter] || 0) +
                    Number(ball.batterRuns);
            }
        }

        const topScorer = Object.entries(batterScores)
            .sort((a, b) => b[1] - a[1])[0] || null;

        const facts = {
            matchName: match.name,
            team1: match.team1,
            team2: match.team2,
            status: match.status,
            cycle,
            innings,
            runs: match.runs,
            wickets: match.wickets,
            overs: match.overs,
            legalBalls,
            extras: match.extras,
            runRate,
            target: match.target,
            maxOvers: match.maxOvers,
            lastOverRuns,
            topScorer: topScorer
                ? { name: topScorer[0], runs: topScorer[1] }
                : "Player-level batting data is not stored"
        };

        const answer = await answerMatchQuestion(
            question,
            facts
        );

        return res.json({ answer });

    } catch (error) {
        console.error("Ask Match error:", error.message);

        return res.status(503).json({
            message: "Match assistant is temporarily unavailable"
        });
    }
});

module.exports = router;
