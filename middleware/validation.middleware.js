const validateAppointment = (req, res, next) => {
    const { doctor, date, time } = req.body;
    const errors = [];

    if (!doctor) errors.push("Doctor ID is required");
    if (!date) errors.push("Date is required");
    if (!time) errors.push("Time is required");

    if (errors.length > 0) {
        return res.status(400).json({ errors });
    }
    next();
};