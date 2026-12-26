
let blockedUntil = 0;
let blockedReason = "";

function getErrorText(error) {
    return String(error?.message || error || "");
}

function disableAI(error) {
    const message = getErrorText(error);

    const isQuotaError =
        Number(error?.status) === 429 ||
        Number(error?.code) === 429 ||
        message.includes("RESOURCE_EXHAUSTED") ||
        message.toLowerCase().includes("quota exceeded");

    if (!isQuotaError) return false;

    // Read Google's retry delay, when supplied.
    const retryMatch = message.match(/"retryDelay"\s*:\s*"(\d+)s"/);

    // Default cooldown: 1 hour.
    const retrySeconds = retryMatch
        ? Number(retryMatch[1])
        : 3600;

    blockedUntil = Math.max(
        blockedUntil,
        Date.now() + retrySeconds * 1000
    );

    blockedReason = "Gemini API quota exceeded";

    console.warn(
        `Gemini temporarily disabled for ${Math.ceil(retrySeconds / 60)} minutes.`
    );

    return true;
}

function isAIAvailable() {
    return Boolean(process.env.GEMINI_API_KEY) &&
        Date.now() >= blockedUntil;
}

function getAIStatus() {
    if (!process.env.GEMINI_API_KEY) {
        return {
            available: false,
            reason: "Gemini API key is missing"
        };
    }

    if (Date.now() < blockedUntil) {
        return {
            available: false,
            reason: blockedReason,
            retryInSeconds: Math.ceil(
                (blockedUntil - Date.now()) / 1000
            )
        };
    }

    return {
        available: true,
        reason: "Gemini API available"
    };
}

module.exports = {
    disableAI,
    isAIAvailable,
    getAIStatus
};
