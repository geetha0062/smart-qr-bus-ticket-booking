const mongoose = require('mongoose');

const healthcareSchema = new mongoose.Schema({
  bloodGroup: { type: String, default: '' },
  emergencyContactName: { type: String, default: '' },
  emergencyContactPhone: { type: String, default: '' },
  allergies: { type: String, default: '' },
  medicalConditions: { type: String, default: '' }
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, index: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['passenger', 'conductor', 'admin'], default: 'passenger' },
  healthcareInfo: { type: healthcareSchema, default: () => ({}) }
}, {
  timestamps: true
});

module.exports = mongoose.model('User', userSchema);
