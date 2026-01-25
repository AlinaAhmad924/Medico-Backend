const User = require("../models/User");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

exports.register = async(req, res) => {
    try {
        const { name, email, password, role } = req.body;
        
        console.log("📝 Registration attempt:", { name, email, role });
        
        // Simple validation
        if (!name || !email || !password || !role) {
            return res.status(400).json({ 
                message: "All fields are required" 
            });
        }
        
        // Check if user exists
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({ message: "User already exists" });
        }
        
        // Create user
        const user = new User({
            name: name.trim(),
            email: email.toLowerCase(),
            password: await bcrypt.hash(password, 10),
            role: role.toLowerCase()
        });
        
        await user.save();
        
        res.status(201).json({
            message: "User created successfully",
            userId: user._id
        });
    } catch (err) {
        console.error("Registration error:", err.message);
        
        if (err.code === 11000) {
            return res.status(400).json({ message: "Email already registered" });
        }
        
        res.status(500).json({ message: "Registration failed" });
    }
};

exports.login = async(req, res) => {
    try {
        const { email, password } = req.body;
        
        const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
        if (!user) {
            return res.status(401).json({ message: "Invalid credentials" });
        }
        
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: "Invalid credentials" });
        }
        
        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );
        
        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            maxAge: 24 * 60 * 60 * 1000
        });
        
        res.json({
            message: "Login successful",
            user: { id: user._id, name: user.name, email: user.email, role: user.role }
        });
    } catch (err) {
        console.error("Login error:", err);
        res.status(500).json({ message: "Login failed" });
    }
};

exports.logout = (req, res) => {
    res.clearCookie("token");
    res.json({ message: "Logged out successfully" });
};
