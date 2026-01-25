require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const morgan = require("morgan");
const connectDB = require("./config/db");
const mongoose = require("mongoose");
const http = require("http");
if (!process.env.JWT_SECRET) {
    console.error("FATAL ERROR: JWT_SECRET is not defined");
    process.exit(1);
}
if (!process.env.MONGODB_URI) {
    console.error("FATAL ERROR: MONGODB_URI is not defined");
    process.exit(1);
}
if (!process.env.FRONTEND_URL) {
    console.error("FATAL ERROR: FRONTEND_URL is not defined");
    process.exit(1);
}
// ✅ Socket.IO deps
const { Server } = require("socket.io");
const cookie = require("cookie");
const jwt = require("jsonwebtoken");

const app = express();
const server = http.createServer(app);

// ✅ Environment validation
if (!process.env.JWT_SECRET) {
    console.error("FATAL ERROR: JWT_SECRET is not defined");
    process.exit(1);
}

// ✅ Connect to database
connectDB();

// ✅ Security middleware
app.use(helmet());

// ✅ Rate limiting for auth routes
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
});
app.use("/api/auth/login", authLimiter);

// ✅ Request logging
app.use(morgan("dev"));

// ✅ CORS configuration
app.use(
    cors({
        origin: process.env.FRONTEND_URL,
        credentials: true,
    })
);

// ✅ Body parsing
app.use(express.json());
app.use(cookieParser());

// ✅ Socket.IO init
const io = new Server(server, {
    cors: {
        origin: process.env.FRONTEND_URL,
        credentials: true,
    },
});


// Make io available in controllers (req.app.get("io"))
app.set("io", io);

// ✅ Socket auth (reads JWT from cookie "token")
io.use((socket, next) => {
    try {
        const cookieHeader = (socket.handshake.headers && socket.handshake.headers.cookie) || "";
        const parsed = cookie.parse(cookieHeader);
        const token = parsed.token;

        if (!token) return next(new Error("Not authenticated"));

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.user = decoded; // { id, role }
        next();
    } catch (err) {
        next(new Error("Invalid token"));
    }
});

// ✅ Socket events
io.on("connection", (socket) => {
    // join appointment room
    socket.on("joinRoom", ({ appointmentId }) => {
        if (!appointmentId) return;
        socket.join(`appointment:${appointmentId}`);
    });

    socket.on("leaveRoom", ({ appointmentId }) => {
        if (!appointmentId) return;
        socket.leave(`appointment:${appointmentId}`);
    });

    // typing indicator
    socket.on("typing", ({ appointmentId, isTyping }) => {
        if (!appointmentId) return;
        socket.to(`appointment:${appointmentId}`).emit("typing", {
            appointmentId,
            userId: socket.user && socket.user.id,
            isTyping: !!isTyping,
        });
    });

    socket.on("disconnect", () => {
        // optional: cleanup logs
    });
});

// ✅ (optional) Dev logging middleware
if (process.env.NODE_ENV === "development") {
    app.use((req, res, next) => {
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
        next();
    });
}

// ✅ Test endpoints
app.get("/test", (req, res) => {
    res.json({
        status: "OK",
        timestamp: new Date().toISOString(),
        message: "Backend is running",
    });
});

app.post("/test-post", (req, res) => {
    console.log("Test POST received:", req.body);
    res.json({
        received: req.body,
        message: "POST request successful",
    });
});

// ✅ Health check
app.get("/api/health", (req, res) => {
    res.json({
        status: "OK",
        serverTime: new Date().toISOString(),
        database: mongoose.connection.readyState === 1 ? "Connected" : "Disconnected",
        uptime: process.uptime(),
    });
});

// ✅ Root route
app.get("/", (req, res) => {
    res.send("Medico Backend Running");
});

// ✅ Routes
app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/appointments", require("./routes/appointment.routes"));
app.use("/api/ai", require("./routes/ai.routes"));

// ✅ NEW: chat routes
app.use("/api/chat", require("./routes/chat.routes"));

// ✅ 404 handler
app.use("/", (req, res) => {
    res.status(404).json({
        message: "Route not found",
        attemptedPath: req.originalUrl,
        method: req.method,
    });
});

// ✅ Global error handler
app.use((err, req, res, next) => {
    console.error("🔥 ERROR:", {
        message: err.message,
        stack: err.stack,
        code: err.code,
        name: err.name,
    });

    const statusCode = err.statusCode || 500;

    res.status(statusCode).json({
        message: "Something went wrong!",
        error: process.env.NODE_ENV === "development" ? { message: err.message, stack: err.stack } : {},
    });
});

// ✅ Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

// ✅ Export for testing
module.exports = { app, server };