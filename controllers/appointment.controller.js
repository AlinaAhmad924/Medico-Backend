const mongoose = require('mongoose');
const Appointment = require('../models/appointment.model');
const User = require('../models/User');

// CREATE appointment (Patient)
exports.createAppointment = async(req, res) => {
    try {
        console.log('📅 Create appointment request:', {
            user: req.user,
            body: req.body
        });

        const { doctor, date, time } = req.body;

        // Validate input
        if (!doctor || !date || !time) {
            return res.status(400).json({
                message: "Doctor, date and time are required"
            });
        }

        // Validate doctor ID format
        if (!mongoose.Types.ObjectId.isValid(doctor)) {
            return res.status(400).json({ message: "Invalid doctor ID" });
        }

        // Prevent self-appointment
        if (doctor === req.user.id) {
            return res.status(400).json({
                message: "Cannot book appointment with yourself"
            });
        }

        // Validate doctor exists and is a doctor
        const doctorUser = await User.findById(doctor);
        if (!doctorUser) {
            return res.status(404).json({ message: "Doctor not found" });
        }
        if (doctorUser.role !== 'doctor') {
            return res.status(400).json({
                message: "Selected user is not a doctor"
            });
        }

        // Validate date format (YYYY-MM-DD)
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(date)) {
            return res.status(400).json({
                message: "Date must be in YYYY-MM-DD format"
            });
        }

        // Validate time format (HH:MM 24-hour)
        const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
        if (!timeRegex.test(time)) {
            return res.status(400).json({
                message: "Time must be in HH:MM format (24-hour)"
            });
        }

        // Check for existing appointment
        const existingAppointment = await Appointment.findOne({
            doctor: doctor,
            date: date,
            time: time,
            status: { $in: ["pending", "approved"] }
        });

        if (existingAppointment) {
            return res.status(400).json({
                message: "Doctor is already booked for this time"
            });
        }

        // Create appointment
        const appointment = new Appointment({
            patient: req.user.id,
            doctor: doctor,
            date: date,
            time: time
        });

        await appointment.save();

        console.log('✅ Appointment created:', appointment._id);

        res.status(201).json(appointment);
    } catch (error) {
        console.error('🔥 CREATE APPOINTMENT ERROR:', {
            message: error.message,
            stack: error.stack,
            code: error.code,
            name: error.name
        });

        if (error.code === 11000) {
            return res.status(400).json({
                message: "Doctor is already booked for this time"
            });
        }

        if (error.name === 'ValidationError') {
            return res.status(400).json({
                message: "Validation failed",
                errors: Object.values(error.errors).map(e => e.message)
            });
        }

        res.status(500).json({
            message: "Server error",
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// GET single appointment by ID (Patient or Doctor)
exports.getAppointmentById = async(req, res) => {
    try {
        const appointment = await Appointment.findById(req.params.id)
            .populate("doctor", "name email")
            .populate("patient", "name email");

        if (!appointment) {
            return res.status(404).json({
                message: "Appointment not found"
            });
        }

        // Patient can only view own appointment
        if (
            req.user.role === "patient" &&
            appointment.patient._id.toString() !== req.user.id
        ) {
            return res.status(403).json({
                message: "Forbidden"
            });
        }

        // Doctor can only view own appointment
        if (
            req.user.role === "doctor" &&
            appointment.doctor._id.toString() !== req.user.id
        ) {
            return res.status(403).json({
                message: "Forbidden"
            });
        }

        res.status(200).json(appointment);
    } catch (error) {
        console.error('🔥 GET APPOINTMENT ERROR:', error);
        res.status(500).json({
            message: "Server error"
        });
    }
};

// GET appointments (Patient OR Doctor)
exports.getAppointments = async(req, res) => {
    try {
        let filter = {};

        if (req.user.role === "patient") {
            filter.patient = req.user.id;
        }

        if (req.user.role === "doctor") {
            filter.doctor = req.user.id;
        }

        const appointments = await Appointment.find(filter)
            .populate("doctor", "name email")
            .populate("patient", "name email")
            .sort({ date: -1, time: -1 });

        res.json(appointments);
    } catch (err) {
        console.error('🔥 GET APPOINTMENTS ERROR:', err);
        res.status(500).json({ message: "Server error" });
    }
};

// CANCEL appointment (Patient OR Doctor)
exports.cancelAppointment = async(req, res) => {
    try {
        const appointment = await Appointment.findById(req.params.id);

        if (!appointment) {
            return res.status(404).json({ message: "Appointment not found" });
        }

        // Patient can cancel only own appointment
        if (
            req.user.role === "patient" &&
            appointment.patient.toString() !== req.user.id
        ) {
            return res.status(403).json({ message: "Forbidden" });
        }

        // Patient cannot cancel approved appointment
        if (req.user.role === "patient" && appointment.status === "approved") {
            return res.status(400).json({
                message: "Approved appointment cannot be cancelled"
            });
        }

        appointment.status = "cancelled";
        await appointment.save();

        res.json({ message: "Appointment cancelled" });
    } catch (err) {
        console.error('🔥 CANCEL APPOINTMENT ERROR:', err);
        res.status(500).json({ message: "Server error" });
    }
};

// UPDATE status (Doctor only)
exports.updateStatus = async(req, res) => {
    try {
        const { status } = req.body;

        // Validate status
        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({
                message: "Status must be approved or rejected"
            });
        }

        // Find appointment
        const appointment = await Appointment.findOne({
            _id: req.params.id,
            doctor: req.user.id
        });

        if (!appointment) {
            return res.status(404).json({
                message: "Appointment not found"
            });
        }

        // Update status
        appointment.status = status;
        await appointment.save();

        res.status(200).json(appointment);
    } catch (error) {
        console.error('🔥 UPDATE STATUS ERROR:', error);
        res.status(500).json({ message: "Server error" });
    }
};