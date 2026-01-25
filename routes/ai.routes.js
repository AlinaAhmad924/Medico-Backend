// routes/ai.routes.js
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/auth.middleware");
const { symptomCheck, triage, summarizeNotes } = require("../controllers/ai.controller");

router.post("/symptoms", authMiddleware, symptomCheck);

// NEW
router.post("/triage", authMiddleware, triage);
router.post("/summarize-notes", authMiddleware, summarizeNotes);

module.exports = router;