const express = require('express');
const router = express.Router();
const Bus = require('../models/Bus');
const { protect, authorize } = require('../middleware/auth');

// Apply protection to all routes in this router
router.use(protect);

// GET all buses (Available to Admin and Conductor)
router.get('/', authorize(['admin', 'conductor']), async (req, res) => {
  try {
    const buses = await Bus.find({});
    res.json(buses);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST create bus (Admin only)
router.post('/', authorize('admin'), async (req, res) => {
  try {
    const { busNumber, name, totalSeats, type } = req.body;
    
    const busExists = await Bus.findOne({ busNumber });
    if (busExists) {
      return res.status(400).json({ message: 'Bus with this number already exists' });
    }

    const bus = await Bus.create({ busNumber, name, totalSeats, type });
    res.status(201).json(bus);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT update bus (Admin only)
router.put('/:id', authorize('admin'), async (req, res) => {
  try {
    const bus = await Bus.findById(req.params.id);
    if (!bus) {
      return res.status(404).json({ message: 'Bus not found' });
    }

    bus.busNumber = req.body.busNumber || bus.busNumber;
    bus.name = req.body.name || bus.name;
    bus.totalSeats = req.body.totalSeats || bus.totalSeats;
    bus.type = req.body.type || bus.type;

    const updatedBus = await bus.save();
    res.json(updatedBus);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE bus (Admin only)
router.delete('/:id', authorize('admin'), async (req, res) => {
  try {
    const bus = await Bus.findById(req.params.id);
    if (!bus) {
      return res.status(404).json({ message: 'Bus not found' });
    }

    await Bus.deleteOne({ _id: req.params.id });
    res.json({ message: 'Bus removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
