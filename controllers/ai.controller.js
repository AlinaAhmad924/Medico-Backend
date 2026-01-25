// controllers/ai.controller.js
const { analyzeSymptoms, triageSymptomsJSON, summarizeNotesJSON } = require("../services/ai.service");
const mongoose = require("mongoose");
const Appointment = require("../models/appointment.model");

// Existing endpoint (keep)
exports.symptomCheck = async(req, res) => {
    try {
        const { symptoms } = req.body;

        if (!symptoms || symptoms.trim().length === 0) {
            return res.status(400).json({ message: "Symptoms description is required" });
        }

        const analysis = await analyzeSymptoms(symptoms);

        res.json({
            message: "Symptoms analyzed successfully",
            analysis,
            disclaimer: "This is AI-generated advice. Please consult a real doctor for medical concerns.",
        });
    } catch (error) {
        console.error("❌ Symptom check error:", error);
        res.status(500).json({
            message: "Failed to analyze symptoms",
            error: process.env.NODE_ENV === "development" ? error.message : undefined,
        });
    }
};

// NEW: /api/ai/triage
exports.triage = async(req, res) => {
    try {
        const { symptoms } = req.body;

        if (!symptoms || symptoms.trim().length < 3) {
            return res.status(400).json({ message: "Symptoms description is required" });
        }

        const triage = await triageSymptomsJSON(symptoms);

        res.json({
            message: "Triage generated successfully",
            triage,
        });
    } catch (error) {
        console.error("❌ Triage error:", error);
        res.status(500).json({ message: "Failed to generate triage" });
    }
};

// NEW: /api/ai/summarize-notes (doctor only)
exports.summarizeNotes = async(req, res) => {
    try {
        const { appointmentId, notes } = req.body;

        if (req.user.role !== "doctor") {
            return res.status(403).json({ message: "Forbidden" });
        }

        if (!appointmentId || !mongoose.Types.ObjectId.isValid(appointmentId)) {
            return res.status(400).json({ message: "Valid appointmentId is required" });
        }

        if (!notes || notes.trim().length < 5) {
            return res.status(400).json({ message: "Notes are required" });
        }

        const appointment = await Appointment.findOne({
            _id: appointmentId,
            doctor: req.user.id,
        }).select("_id doctor patient status");

        if (!appointment) {
            return res.status(404).json({ message: "Appointment not found" });
        }

        const summary = await summarizeNotesJSON(notes);

        res.json({
            message: "Notes summarized successfully",
            summary,
            disclaimer: "Doctor verification required.",
        });
    } catch (error) {
        console.error("❌ Summarize notes error:", error);
        res.status(500).json({ message: "Failed to summarize notes" });
    }
};