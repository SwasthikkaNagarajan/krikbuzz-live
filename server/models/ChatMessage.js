
const mongoose = require("mongoose");

const chatMessageSchema = new mongoose.Schema({
    matchId: {
        type: String,
        required: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    userName: {
        type: String,
        required: true
    },
    text: {
        type: String,
        required: true,
        maxlength: 500
    },
    moderated: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

chatMessageSchema.index({ matchId: 1, createdAt: -1 });

module.exports = mongoose.model("ChatMessage", chatMessageSchema);
