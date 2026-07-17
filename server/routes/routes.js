const express = require('express');
const router = express.Router();
const Route = require('../models/Route');
const { protect, authorize } = require('../middleware/auth');

// Apply protection to all routes in this router
router.use(protect);

// GET all routes (Admin and Conductor, and general passengers can view routes when searching, so let's allow passenger too)
router.get('/', authorize(['admin', 'conductor', 'passenger']), async (req, res) => {
  try {
    const routes = await Route.find({});
    res.json(routes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST create route (Admin only)
router.post('/', authorize('admin'), async (req, res) => {
  try {
    const { name, stops } = req.body;
    
    if (!stops || stops.length < 2) {
      return res.status(400).json({ message: 'A route must have at least 2 stops (source and destination)' });
    }

    // Ensure stops are sorted by sequence
    const sortedStops = [...stops].sort((a, b) => a.sequence - b.sequence);

    const route = await Route.create({ name, stops: sortedStops });
    res.status(201).json(route);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT update route (Admin only)
router.put('/:id', authorize('admin'), async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      return res.status(404).json({ message: 'Route not found' });
    }

    route.name = req.body.name || route.name;
    if (req.body.stops) {
      if (req.body.stops.length < 2) {
        return res.status(400).json({ message: 'A route must have at least 2 stops' });
      }
      route.stops = [...req.body.stops].sort((a, b) => a.sequence - b.sequence);
    }

    const updatedRoute = await route.save();
    res.json(updatedRoute);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE route (Admin only)
router.delete('/:id', authorize('admin'), async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      return res.status(404).json({ message: 'Route not found' });
    }

    await Route.deleteOne({ _id: req.params.id });
    res.json({ message: 'Route removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
