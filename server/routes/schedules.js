const express = require('express');
const router = express.Router();
const Schedule = require('../models/Schedule');
const { protect, authorize } = require('../middleware/auth');

// Apply protection to all routes in this router
router.use(protect);

// GET all schedules (Passenger, Conductor, Admin can view)
router.get('/', authorize(['admin', 'conductor', 'passenger']), async (req, res) => {
  try {
    const schedules = await Schedule.find({})
      .populate('bus')
      .populate('route');
    res.json(schedules);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST create schedule (Admin only)
router.post('/', authorize('admin'), async (req, res) => {
  try {
    const { bus, route, departureTime, arrivalTime, farePerKm, isActive } = req.body;

    const schedule = await Schedule.create({
      bus,
      route,
      departureTime,
      arrivalTime,
      farePerKm: farePerKm || 2.0,
      isActive: isActive !== undefined ? isActive : true
    });

    const populatedSchedule = await Schedule.findById(schedule._id)
      .populate('bus')
      .populate('route');

    res.status(201).json(populatedSchedule);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT update schedule (Admin only)
router.put('/:id', authorize('admin'), async (req, res) => {
  try {
    const schedule = await Schedule.findById(req.params.id);
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }

    schedule.bus = req.body.bus || schedule.bus;
    schedule.route = req.body.route || schedule.route;
    schedule.departureTime = req.body.departureTime || schedule.departureTime;
    schedule.arrivalTime = req.body.arrivalTime || schedule.arrivalTime;
    schedule.farePerKm = req.body.farePerKm !== undefined ? req.body.farePerKm : schedule.farePerKm;
    schedule.isActive = req.body.isActive !== undefined ? req.body.isActive : schedule.isActive;

    const updatedSchedule = await schedule.save();
    const populatedSchedule = await Schedule.findById(updatedSchedule._id)
      .populate('bus')
      .populate('route');

    res.json(populatedSchedule);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE schedule (Admin only)
router.delete('/:id', authorize('admin'), async (req, res) => {
  try {
    const schedule = await Schedule.findById(req.params.id);
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }

    await Schedule.deleteOne({ _id: req.params.id });
    res.json({ message: 'Schedule removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
