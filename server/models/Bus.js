const mongoose = require('mongoose');

const busSchema = new mongoose.Schema({
  busNumber: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  totalSeats: { type: Number, required: true, default: 40 },
  type: { type: String, enum: ['AC Sleeper', 'AC Seater', 'Non-AC Sleeper', 'Non-AC Seater'], required: true }
}, {
  timestamps: true
});

module.exports = mongoose.model('Bus', busSchema);
