// Admin routes
router.get('/api/admin/stats', roleMiddleware('admin'), async(req, res) => {
    const stats = {
        totalUsers: await User.countDocuments(),
        totalAppointments: await Appointment.countDocuments(),
        appointmentsByStatus: await Appointment.aggregate([
            { $group: { _id: '$status', count: { $sum: 1 } } }
        ]),
        revenue: await calculateRevenue(),
        popularDoctors: await getPopularDoctors()
    };
    res.json(stats);
});