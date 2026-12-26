
const mongoose = require("mongoose");

const ballSchema = new mongoose.Schema({
    matchId: {
        type: String,
        required: true,
        default: "demo"
    },
    seq: {
        type: Number,
        required: true
    },
    cycle: {
        type: Number,
        default: 1
    },
    innings: {
        type: Number,
        default: 1
    },
    over: {
        type: Number,
        required: true
    },
    ballInOver: {
        type: Number,
        required: true
    },
    runs: {
        type: Number,
        default: 0
    },
    batterRuns: {
        type: Number,
        default: 0
    },
    extras: {
        type: Number,
        default: 0
    },
    extraType: {
        type: String,
        enum: ["none", "wide", "no-ball", "bye", "leg-bye"],
        default: "none"
    },
    isLegal: {
        type: Boolean,
        default: true
    },
    wickets: {
        type: Number,
        default: 0
    },
    wicketType: {
        type: String,
        default: ""
    },
    commentary: {
        type: String,
        default: ""
    }
}, { timestamps: true });

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

module.exports = mongoose.model("Ball", ballSchema);
