// routes/chat.routes.js
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/auth.middleware");
const { getMessages, sendMessage, markRead } = require("../controllers/chat.controller");

router.get("/:appointmentId/messages", authMiddleware, getMessages);
router.post("/:appointmentId/messages", authMiddleware, sendMessage);
router.patch("/:appointmentId/read", authMiddleware, markRead);

module.exports = router;