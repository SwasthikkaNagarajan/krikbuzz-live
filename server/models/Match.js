
const mongoose = require("mongoose");

const inningsSchema = new mongoose.Schema({
    innings: {
        type: Number,
        required: true
    },
    battingTeam: {
        type: String,
        required: true
    },
    runs: {
        type: Number,
        default: 0
    },
    wickets: {
        type: Number,
        default: 0
    },
    legalBalls: {
        type: Number,
        default: 0
    },
    extras: {
        type: Number,
        default: 0
    },
    completed: {
        type: Boolean,
        default: false
    }
}, { _id: false });

const matchSchema = new mongoose.Schema({
    _id: {
        type: String,
        default: "demo"
    },
    name: {
        type: String,
        required: true
    },
    team1: {
        type: String,
        required: true
    },
    team2: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ["Live", "Innings Break", "Completed"],
        default: "Live"
    },
    runs: {
        type: Number,
        default: 0
    },
    wickets: {
        type: Number,
        default: 0
    },
    overs: {
        type: Number,
        default: 0
    },
    currentInnings: {
        type: Number,
        default: 1
    },
    legalBalls: {
        type: Number,
        default: 0
    },
    extras: {
        type: Number,
        default: 0
    },
    maxOvers: {
        type: Number,
        default: 20
    },
    target: {
        type: Number,
        default: null
    },
    cycle: {
        type: Number,
        default: 1
    },
    inningsScores: {
        type: [inningsSchema],
        default: []
    }
}, { timestamps: true });

module.exports = mongoose.model("Match", matchSchema);
