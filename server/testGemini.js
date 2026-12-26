
require("dotenv").config();

async function testGemini() {
    try {
        if (!process.env.GEMINI_API_KEY) {
            throw new Error("Gemini API key is missing");
        }

        const { GoogleGenAI } = await import("@google/genai");

        const ai = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });

        const model =
            process.env.GEMINI_MODEL || "gemini-3.8-flash";

        console.log("Testing Gemini connection...");
        console.log("Model:", model);

        const response = await ai.models.generateContent({
            model,
            contents: "Reply with exactly GEMINI_OK"
        });

        console.log("Gemini API connection successful!");
        console.log("Response:", response.text);

    } catch (error) {
        console.error("Gemini API test failed!");
        console.error("Status:", error.status || error.code || "Unknown");
        console.error("Error:", error.message);

        process.exitCode = 1;
    }
}

testGemini();
