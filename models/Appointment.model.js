const mongoose = require('mongoose');

const AppointmentSchema = new mongoose.Schema({
    doctor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    patient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    date: {
        type: String,
        required: true
    },
    time: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'cancelled'],
        default: 'pending'
    }
}, { timestamps: true });
AppointmentSchema.index({ doctor: 1, date: 1, time: 1 }, {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'approved'] } }
});
module.exports = mongoose.model('Appointment', AppointmentSchema);