const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

exports.sendAppointmentConfirmation = async(patient, doctor, appointment) => {
    try {
        await transporter.sendMail({
            from: '"Medico System" <noreply@medico.com>',
            to: patient.email,
            subject: 'Appointment Confirmation',
            html: `
                <h1>Appointment Booked!</h1>
                <p>Your appointment with Dr. ${doctor.name} is confirmed.</p>
                <p><strong>Date:</strong> ${appointment.date}</p>
                <p><strong>Time:</strong> ${appointment.time}</p>
                <p><strong>Status:</strong> ${appointment.status}</p>
            `
        });
        console.log('✅ Email sent to:', patient.email);
    } catch (error) {
        console.error('❌ Email error:', error.message);
    }
};