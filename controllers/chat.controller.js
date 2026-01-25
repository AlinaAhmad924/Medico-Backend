// controllers/chat.controller.js
const mongoose = require("mongoose");
const Appointment = require("../models/appointment.model");
const Message = require("../models/message.model");

/**
 * Checks if current user belongs to appointment (doctor or patient)
 */
async function getAuthorizedAppointment(appointmentId, userId) {
    if (!mongoose.Types.ObjectId.isValid(appointmentId)) return null;

    const appt = await Appointment.findById(appointmentId).select("doctor patient");
    if (!appt) return null;

    const isDoctor = appt.doctor.toString() === userId;
    const isPatient = appt.patient.toString() === userId;

    if (!isDoctor && !isPatient) return null;

    return appt;
}

/**
 * GET /api/chat/:appointmentId/messages
 * Returns message history for this appointment (doctor/patient only)
 */
exports.getMessages = async(req, res) => {
    try {
        const { appointmentId } = req.params;
        const appt = await getAuthorizedAppointment(appointmentId, req.user.id);

        if (!appt) return res.status(403).json({ message: "Forbidden" });

        const limit = Math.min(parseInt(req.query.limit || "50", 10), 200);
        const skip = Math.max(parseInt(req.query.skip || "0", 10), 0);

        const messages = await Message.find({ appointmentId })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        // Return newest-last for UI convenience
        res.json(messages.reverse());
    } catch (err) {
        console.error("🔥 GET MESSAGES ERROR:", err);
        res.status(500).json({ message: "Server error" });
    }
};

/**
 * POST /api/chat/:appointmentId/messages
 * Saves message + emits socket event to room
 */
exports.sendMessage = async(req, res) => {
    try {
        const { appointmentId } = req.params;
        const { text, attachments } = req.body;

        const appt = await getAuthorizedAppointment(appointmentId, req.user.id);
        if (!appt) return res.status(403).json({ message: "Forbidden" });

        const cleanText = (text || "").trim();
        const hasAttachments = Array.isArray(attachments) && attachments.length > 0;

        if (!cleanText && !hasAttachments) {
            return res.status(400).json({ message: "Message text or attachment is required" });
        }

        // Determine receiver
        const receiverId =
            appt.doctor.toString() === req.user.id ? appt.patient.toString() : appt.doctor.toString();

        const msg = await Message.create({
            appointmentId,
            senderId: req.user.id,
            receiverId,
            text: cleanText,
            attachments: hasAttachments ? attachments : [],
        });

        // Emit to room (Socket.IO)
        const io = req.app.get("io");
        if (io) {
            io.to(`appointment:${appointmentId}`).emit("newMessage", {
                _id: msg._id,
                appointmentId: msg.appointmentId,
                senderId: msg.senderId,
                receiverId: msg.receiverId,
                text: msg.text,
                attachments: msg.attachments,
                readAt: msg.readAt,
                createdAt: msg.createdAt,
            });
        }

        res.status(201).json(msg);
    } catch (err) {
        console.error("🔥 SEND MESSAGE ERROR:", err);
        res.status(500).json({ message: "Server error" });
    }
};

/**
 * PATCH /api/chat/:appointmentId/read
 * Marks all messages "received by me" as read for this appointment
 */
exports.markRead = async(req, res) => {
    try {
        const { appointmentId } = req.params;
        const appt = await getAuthorizedAppointment(appointmentId, req.user.id);

        if (!appt) return res.status(403).json({ message: "Forbidden" });

        const result = await Message.updateMany({
            appointmentId,
            receiverId: req.user.id,
            readAt: null,
        }, { $set: { readAt: new Date() } });

        // Emit read receipt
        const io = req.app.get("io");
        if (io) {
            io.to(`appointment:${appointmentId}`).emit("readReceipt", {
                appointmentId,
                readerId: req.user.id,
            });
        }

        res.json({ message: "Messages marked as read", modified: result.modifiedCount || 0 });
    } catch (err) {
        console.error("🔥 MARK READ ERROR:", err);
        res.status(500).json({ message: "Server error" });
    }
};