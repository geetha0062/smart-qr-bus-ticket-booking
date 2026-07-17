const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema({
  bus: { type: mongoose.Schema.Types.ObjectId, ref: 'Bus', required: true },
  route: { type: mongoose.Schema.Types.ObjectId, ref: 'Route', required: true },
  departureTime: { type: String, required: true }, // "HH:MM" format
  arrivalTime: { type: String, required: true }, // "HH:MM" format
  farePerKm: { type: Number, required: true, default: 2.0 }, // Base rate per kilometer
  isActive: { type: Boolean, default: true }
}, {
  timestamps: true
});

module.exports = mongoose.model('Schedule', scheduleSchema);
