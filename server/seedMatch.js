require("dotenv").config();

const mongoose = require("mongoose");
const Match = require("./models/Match");

async function seedMatch() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        await Match.findOneAndUpdate(
            { _id: "demo" },
            {
                _id: "demo",
                name: "India vs Australia",
                team1: "India",
                team2: "Australia",
                status: "Live",
                runs: 0,
                wickets: 0,
                overs: 0
            },
            { upsert: true, new: true }
        );

        console.log("Demo match created successfully!");
    } catch (error) {
        console.error("Error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

seedMatch();