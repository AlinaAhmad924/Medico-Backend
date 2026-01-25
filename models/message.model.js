// models/message.model.js
const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema({
    appointmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Appointment",
        required: true,
        index: true,
    },
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    receiverId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    text: {
        type: String,
        trim: true,
        maxlength: 2000,
        default: "",
    },
    attachments: [{
        url: { type: String, trim: true },
        type: { type: String, trim: true }, // "image", "pdf", etc (optional)
    }, ],
    readAt: { type: Date, default: null },
}, { timestamps: true });

MessageSchema.index({ appointmentId: 1, createdAt: 1 });
MessageSchema.index({ receiverId: 1, readAt: 1 });

module.exports = mongoose.model("Message", MessageSchema);