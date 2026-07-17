const mongoose = require('mongoose');

const stopSchema = new mongoose.Schema({
  stopName: { type: String, required: true },
  sequence: { type: Number, required: true }, // 0 for source, 1, 2, ... for subsequent stops
  distanceFromStart: { type: Number, required: true }, // in kilometers
  durationFromStart: { type: Number, required: true } // in minutes
}, { _id: false });

const routeSchema = new mongoose.Schema({
  name: { type: String, required: true }, // e.g. "Bengaluru to Trichy"
  stops: { type: [stopSchema], required: true }
}, {
  timestamps: true
});

module.exports = mongoose.model('Route', routeSchema);
