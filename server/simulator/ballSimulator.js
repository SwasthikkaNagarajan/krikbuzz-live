
const Match = require("../models/Match");
const Ball = require("../models/Ball");

const {
    broadcastBall,
    broadcastCommentary
} = require("../websocket/websocketServer");

const {
    generateBallCommentary
} = require("../services/aiMatchService");

let sequence = 0;
let simulatorStarted = false;
let isSimulating = false;

const INTERVAL_MS = 3000;

function getBallsFromOvers(overs) {
    const parts = String(overs || 0).split(".");
    const completedOvers = Number(parts[0]) || 0;
    const ballsInOver = Number(parts[1]) || 0;

    return completedOvers * 6 + ballsInOver;
}

function formatOvers(legalBalls) {
    const completedOvers = Math.floor(legalBalls / 6);
    const remainingBalls = legalBalls % 6;

    return Number(
        `${completedOvers}.${remainingBalls}`
    );
}

function randomRuns() {
    const values = [0, 0, 1, 1, 2, 3, 4, 6];

    return values[
        Math.floor(Math.random() * values.length)
    ];
}

function createDelivery(match) {
    const roll = Math.random();

    let batterRuns = 0;
    let extras = 0;
    let extraType = "none";
    let isLegal = true;
    let wickets = 0;
    let wicketType = "";
    let commentary = "";

    if (roll < 0.04) {
        // Wide: not a legal ball.
        extras = Math.random() < 0.25 ? 2 : 1;
        extraType = "wide";
        isLegal = false;

        commentary = `Wide — ${extras} extra run(s)`;

    } else if (roll < 0.07) {
        // No-ball: one penalty run plus batter runs.
        extras = 1;
        extraType = "no-ball";
        isLegal = false;
        batterRuns = randomRuns();

        commentary =
            `No-ball — ${extras} extra + ${batterRuns} batter run(s)`;

    } else if (roll < 0.09) {
        // Bye: legal delivery.
        extras = Math.floor(Math.random() * 3) + 1;
        extraType = "bye";

        commentary = `Bye — ${extras} extra run(s)`;

    } else if (roll < 0.11) {
        // Leg-bye: legal delivery.
        extras = Math.floor(Math.random() * 3) + 1;
        extraType = "leg-bye";

        commentary = `Leg-bye — ${extras} extra run(s)`;

    } else {
        batterRuns = randomRuns();

        if (
            match.wickets < 10 &&
            Math.random() < 0.07
        ) {
            wickets = 1;
            wicketType = "bowled";
            batterRuns = 0;

            commentary = "WICKET! Bowled";
        } else {
            commentary = `${batterRuns} run(s) scored`;
        }
    }

    return {
        runs: batterRuns + extras,
        batterRuns,
        extras,
        extraType,
        isLegal,
        wickets,
        wicketType,
        commentary
    };
}

async function generateCommentaryInBackground(ball) {
    // The live simulator works even without an AI key.
    if (!process.env.GEMINI_API_KEY) return;

    try {
        const commentary = await generateBallCommentary(
            ball.toObject()
        );

        if (!commentary) return;

        await Ball.updateOne(
            { _id: ball._id },
            { $set: { commentary } }
        );

        broadcastCommentary({
            matchId: ball.matchId,
            seq: ball.seq,
            commentary
        });

        console.log(
            `AI commentary generated for ball ${ball.seq}`
        );

    } catch (error) {
        console.error(
            `AI commentary failed for ball ${ball.seq}:`,
            error.message
        );
    }
}

async function resetForNewCycle(match) {
    match.cycle = (match.cycle || 1) + 1;

    match.currentInnings = 1;
    match.runs = 0;
    match.wickets = 0;
    match.legalBalls = 0;
    match.extras = 0;
    match.overs = 0;
    match.target = null;
    match.status = "Live";

    // Previous cycle's scorecard should not affect the new cycle.
    match.inningsScores = [];

    await match.save();

    console.log(`Starting demo cycle ${match.cycle}`);
}

async function completeInnings(match) {
    const innings = Number(match.currentInnings || 1);

    const battingTeam = innings === 1
        ? match.team1
        : match.team2;

    if (!Array.isArray(match.inningsScores)) {
        match.inningsScores = [];
    }

    // Avoid duplicate innings summaries.
    match.inningsScores = match.inningsScores.filter(
        item => item.innings !== innings
    );

    match.inningsScores.push({
        innings,
        battingTeam,
        runs: match.runs,
        wickets: match.wickets,
        legalBalls: match.legalBalls,
        extras: match.extras,
        completed: true
    });

    if (innings === 1) {
        match.target = match.runs + 1;
        match.status = "Innings Break";

        await match.save();

        console.log(
            `First innings completed. Target: ${match.target}`
        );

    } else {
        match.status = "Completed";

        await match.save();

        console.log(
            `Match completed! ${match.team2}: ` +
            `${match.runs}/${match.wickets}`
        );
    }
}

async function simulateBall() {
    if (isSimulating) return;

    isSimulating = true;

    try {
        const match = await Match.findById("demo");

        if (!match) {
            console.log("Demo match not found");
            return;
        }

        // Start a fresh demo match after completion.
        if (match.status === "Completed") {
            await resetForNewCycle(match);
            return;
        }

        // Start second innings after first innings break.
        if (match.status === "Innings Break") {
            match.currentInnings = 2;
            match.runs = 0;
            match.wickets = 0;
            match.legalBalls = 0;
            match.extras = 0;
            match.overs = 0;
            match.status = "Live";

            await match.save();

            console.log("Second innings started!");
            return;
        }

        const maxOvers = Number(match.maxOvers) || 20;
        const maxLegalBalls = maxOvers * 6;

        // Check whether the innings has already ended.
        if (
            match.wickets >= 10 ||
            match.legalBalls >= maxLegalBalls
        ) {
            await completeInnings(match);
            return;
        }

        const delivery = createDelivery(match);

        const nextSeq = sequence + 1;

        // Over is zero-based: 0 means first over.
        // ballInOver advances only on legal deliveries.
        const over = Math.floor(match.legalBalls / 6);
        const ballInOver = (match.legalBalls % 6) + 1;

        const ball = await Ball.create({
            matchId: "demo",
            seq: nextSeq,
            cycle: match.cycle || 1,
            innings: match.currentInnings || 1,
            over,
            ballInOver,
            ...delivery
        });

        sequence = nextSeq;

        match.runs += delivery.runs;
        match.wickets += delivery.wickets;
        match.extras += delivery.extras;

        if (delivery.isLegal) {
            match.legalBalls += 1;
        }

        match.overs = formatOvers(match.legalBalls);

        await match.save();

        // Broadcast immediately; AI commentary does not block this.
        broadcastBall(ball.toObject());

        // Generate AI commentary asynchronously.
        void generateCommentaryInBackground(ball);

        console.log(
            `Cycle ${match.cycle} | ` +
            `Innings ${match.currentInnings} | ` +
            `Ball ${sequence}: ` +
            `${match.runs}/${match.wickets} ` +
            `(${match.overs} overs)`
        );

        const inningsFinished =
            match.wickets >= 10 ||
            match.legalBalls >= maxLegalBalls;

        const targetReached =
            match.currentInnings === 2 &&
            match.target !== null &&
            match.runs >= match.target;

        if (inningsFinished || targetReached) {
            await completeInnings(match);
        }

    } catch (error) {
        console.error(
            "Simulator error:",
            error.message
        );

    } finally {
        isSimulating = false;
    }
}

async function startSimulator() {
    if (simulatorStarted) return;

    try {
        const match = await Match.findById("demo");

        if (!match) {
            console.log("Demo match not found. Seed the match first.");
            return;
        }

        // Recover global sequence to prevent duplicate ball IDs.
        const lastBall = await Ball.findOne({
            matchId: "demo"
        }).sort({ seq: -1 });

        sequence = lastBall ? lastBall.seq : 0;

        // Recover old legal-ball data if required.
        if (!match.legalBalls && match.overs > 0) {
            match.legalBalls = getBallsFromOvers(match.overs);
        }

        // Recover from ball records if the score fields were empty.
        if (!match.legalBalls) {
            const currentBalls = await Ball.find({
                matchId: "demo",
                cycle: match.cycle || 1,
                innings: match.currentInnings || 1
            })
                .select("isLegal")
                .lean();

            match.legalBalls = currentBalls.filter(
                ball => ball.isLegal !== false
            ).length;
        }

        match.overs = formatOvers(match.legalBalls);

        await match.save();

        // Finish an already-complete innings instead of resetting
        // the match and losing its current score.
        if (
            match.status === "Live" &&
            (
                match.wickets >= 10 ||
                match.legalBalls >= (Number(match.maxOvers) || 20) * 6
            )
        ) {
            await completeInnings(match);
        }

        simulatorStarted = true;

        console.log("Live ball simulator started!");
        console.log("Continuing from ball:", sequence);

        setInterval(() => {
            void simulateBall();
        }, INTERVAL_MS);

    } catch (error) {
        simulatorStarted = false;

        console.error(
            "Simulator startup error:",
            error.message
        );
    }
}

module.exports = startSimulator;
