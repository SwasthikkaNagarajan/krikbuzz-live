
const {
    disableAI,
    isAIAvailable,
    getAIStatus
} = require("./aiQuota");

let aiClient = null;

async function getAI() {
    if (!isAIAvailable()) {
        throw new Error("Gemini is temporarily unavailable");
    }

    if (!aiClient) {
        const { GoogleGenAI } = await import("@google/genai");

        aiClient = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });
    }

    return aiClient;
}

// Safe commentary generated only from actual delivery data.
function fallbackCommentary(ball) {
    const runs = Number(ball.runs || 0);
    const batterRuns = Number(ball.batterRuns || 0);
    const extras = Number(ball.extras || 0);

    if (Number(ball.wickets || 0) > 0) {
        return "WICKET! A batter has been dismissed.";
    }

    if (ball.extraType === "wide") {
        return `Wide delivery. ${extras} extra run(s) added.`;
    }

    if (ball.extraType === "no-ball") {
        return `No-ball. ${runs} total run(s) added.`;
    }

    if (ball.extraType === "bye") {
        return `${extras} bye run(s) added.`;
    }

    if (ball.extraType === "leg-bye") {
        return `${extras} leg-bye run(s) added.`;
    }

    if (batterRuns === 6) {
        return "Six runs scored from the delivery!";
    }

    if (batterRuns === 4) {
        return "Four runs scored from the delivery!";
    }

    return `${runs} run(s) scored from the delivery.`;
}

// AI commentary with quota protection.
async function generateBallCommentary(ball) {
    if (!isAIAvailable()) {
        return fallbackCommentary(ball);
    }

    try {
        const ai = await getAI();

        const facts = {
            innings: ball.innings,
            over: Number(ball.over) + 1,
            ballInOver: ball.ballInOver,
            runs: ball.runs,
            batterRuns: ball.batterRuns,
            extras: ball.extras,
            extraType: ball.extraType,
            wickets: ball.wickets,
            wicketType: ball.wicketType
        };

        const response = await ai.models.generateContent({
            model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
            contents: `
You are a cricket ball-by-ball commentator.

Write one short commentary sentence.
Use only the given delivery facts.
Do not invent players, teams, scores or match events.

Delivery:
${JSON.stringify(facts)}
`,
            config: {
                temperature: 0.3,
                maxOutputTokens: 60
            }
        });

        const commentary = response.text?.trim();

        return commentary
            ? commentary.replace(/\s+/g, " ").slice(0, 200)
            : fallbackCommentary(ball);

    } catch (error) {
        const quotaError = disableAI(error);

        console.error(
            quotaError
                ? "Gemini quota reached. Using local commentary."
                : "AI commentary error:",
            error.message
        );

        return fallbackCommentary(ball);
    }
}

// Answer common questions from verified database values.
function answerFromDatabase(question, facts) {
    const q = question.toLowerCase();

    const team1 = facts.team1 || "Team 1";
    const team2 = facts.team2 || "Team 2";

    if (
        /current score|score now|what.*score|how many runs/.test(q)
    ) {
        return `${team1} vs ${team2}: ${facts.runs}/${facts.wickets} in ${facts.overs} overs.`;
    }

    if (/run rate|scoring rate/.test(q)) {
        return `The current run rate is ${facts.runRate}.`;
    }

    if (/how many wickets|wickets/.test(q)) {
        return `The current innings has ${facts.wickets} wicket(s).`;
    }

    if (/how many overs|overs bowled|current over/.test(q)) {
        return `The current innings has completed ${facts.overs} overs.`;
    }

    if (/target|runs to win|target score/.test(q)) {
        if (facts.target == null) {
            return "A target has not been set yet.";
        }

        return `The target is ${facts.target} runs.`;
    }

    if (/last over/.test(q)) {
        return `The last over recorded ${facts.lastOverRuns} run(s).`;
    }

    if (/extras|wide|no.?ball|bye|leg.?bye/.test(q)) {
        return `The current innings has ${facts.extras} extra run(s).`;
    }

    if (/top scorer|highest scorer|most runs/.test(q)) {
        if (
            facts.topScorer &&
            typeof facts.topScorer === "object"
        ) {
            return `${facts.topScorer.name} has scored ${facts.topScorer.runs} runs.`;
        }

        return "Player-level batting statistics are not available in the stored data.";
    }

    return "I cannot answer that from the currently stored match data.";
}

// Validate AI numeric facts before returning the answer.
function containsUnsupportedNumbers(answer, facts) {
    const availableNumbers = new Set(
        JSON.stringify(facts).match(/\b\d+(?:\.\d+)?\b/g) || []
    );

    const answerNumbers =
        answer.match(/\b\d+(?:\.\d+)?\b/g) || [];

    return answerNumbers.some(
        number => !availableNumbers.has(number)
    );
}

async function answerMatchQuestion(question, facts) {
    // Use database-backed answers if Gemini is unavailable.
    if (!isAIAvailable()) {
        return answerFromDatabase(question, facts);
    }

    try {
        const ai = await getAI();

        const response = await ai.models.generateContent({
            model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
            contents: `
You are Krikbuzz Live's match assistant.

Answer only from the supplied database facts.
Do not invent statistics, player names or events.
When information is missing, say:
NOT_ENOUGH_DATA

Keep the answer short.

DATABASE FACTS:
${JSON.stringify(facts)}

QUESTION:
${question}
`,
            config: {
                temperature: 0,
                maxOutputTokens: 120
            }
        });

        const answer = response.text?.trim();

        if (
            !answer ||
            answer.includes("NOT_ENOUGH_DATA") ||
            containsUnsupportedNumbers(answer, facts)
        ) {
            return answerFromDatabase(question, facts);
        }

        return answer.slice(0, 500);

    } catch (error) {
        disableAI(error);

        console.error(
            "Ask Match AI unavailable:",
            error.message
        );

        return answerFromDatabase(question, facts);
    }
}

module.exports = {
    generateBallCommentary,
    answerMatchQuestion,
    answerFromDatabase,
    getAIStatus
};
