const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/auth.middleware");
const roleMiddleware = require("../middleware/role.middleware");
const {
    createAppointment,
    getAppointments,
    cancelAppointment,
    updateStatus,
    getAppointmentById
} = require("../controllers/appointment.controller");

// ✅ Patient creates appointment
router.post(
    "/",
    authMiddleware,
    roleMiddleware("patient"), // EXACT case
    createAppointment
);
router.get(
    "/",
    authMiddleware,
    roleMiddleware("patient", "doctor"),
    getAppointments
);
// ✅ Patient sees own appointments
router.get(
    "/:id",
    authMiddleware,
    roleMiddleware("patient", "doctor"),
    getAppointmentById
);

// ✅ Doctor updates appointment status
router.put(
    "/:id/cancel",
    authMiddleware,
    roleMiddleware("patient", "doctor"),
    cancelAppointment,
);
router.put(
    "/:id/status",
    authMiddleware,
    roleMiddleware("doctor"),
    updateStatus
);
module.exports = router;