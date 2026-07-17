const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  ticketId: { type: String, required: true, unique: true, index: true },
  passenger: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  bus: { type: mongoose.Schema.Types.ObjectId, ref: 'Bus', required: true },
  schedule: { type: mongoose.Schema.Types.ObjectId, ref: 'Schedule', required: true },
  travelDate: { type: String, required: true, index: true }, // "YYYY-MM-DD"
  sourceStop: { type: String, required: true },
  destinationStop: { type: String, required: true },
  sourceSequence: { type: Number, required: true },
  destinationSequence: { type: Number, required: true },
  seatNumber: { type: Number, required: true },
  fare: { type: Number, required: true },
  status: { type: String, enum: ['Booked', 'Boarded', 'Cancelled', 'Completed'], default: 'Booked', index: true },
  qrCodeUrl: { type: String }, // Base64 encoding of QR code
  paymentId: { type: String, required: true }
}, {
  timestamps: true
});

module.exports = mongoose.model('Booking', bookingSchema);
