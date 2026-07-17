const express = require('express');
const router = express.Router();
const Booking = require('../models/Booking');
const { protect, authorize } = require('../middleware/auth');
const User = require('../models/User');

// Optional/Conditional auth for ticket verification
// We want passengers/guests to be able to scan and verify ticket validity,
// but only authenticated conductors/admins can see healthcare info.
const optionalProtect = async (req, res, next) => {
  const jwt = require('jsonwebtoken');
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'jwtsecretkey');
      req.user = await User.findById(decoded.id).select('-password');
    } catch (error) {
      console.log('Optional token validation failed:', error.message);
      // Don't fail the request; just proceed as anonymous/passenger
    }
  }
  next();
};

// @route   GET /api/conductor/verify-ticket/:ticketId
// @desc    Verify ticket validity. Exposes healthcare details only to Conductors/Admins.
router.get('/verify-ticket/:ticketId', optionalProtect, async (req, res) => {
  try {
    const { ticketId } = req.params;

    const booking = await Booking.findOne({ ticketId })
      .populate('passenger', 'name email healthcareInfo')
      .populate('bus')
      .populate({
        path: 'schedule',
        populate: { path: 'route' }
      });

    if (!booking) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    // Determine authorization level
    const isConductorOrAdmin = req.user && (req.user.role === 'conductor' || req.user.role === 'admin');

    // Build responsive payload
    const ticketInfo = {
      ticketId: booking.ticketId,
      passengerName: booking.passenger.name,
      passengerEmail: booking.passenger.email,
      busNumber: booking.bus.busNumber,
      busName: booking.bus.name,
      busType: booking.bus.type,
      routeName: booking.schedule?.route?.name || 'Custom Route',
      sourceStop: booking.sourceStop,
      destinationStop: booking.destinationStop,
      seatNumber: booking.seatNumber,
      travelDate: booking.travelDate,
      fare: booking.fare,
      status: booking.status,
      createdAt: booking.createdAt,
      authorizedForHealthcare: isConductorOrAdmin
    };

    if (isConductorOrAdmin) {
      ticketInfo.healthcareInfo = booking.passenger.healthcareInfo;
    } else {
      ticketInfo.healthcareInfo = null; // Hide medical details
    }

    res.json(ticketInfo);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/conductor/board/:ticketId
// @desc    Mark passenger as boarded (Conductor/Admin only)
router.post('/board/:ticketId', protect, authorize(['conductor', 'admin']), async (req, res) => {
  try {
    const { ticketId } = req.params;

    const booking = await Booking.findOne({ ticketId });
    if (!booking) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    if (booking.status === 'Cancelled') {
      return res.status(400).json({ message: 'Cannot board passenger. Ticket has been cancelled' });
    }

    if (booking.status === 'Completed') {
      return res.status(400).json({ message: 'Ticket is already marked as completed' });
    }

    booking.status = 'Boarded';
    await booking.save();

    res.json({
      message: 'Passenger successfully marked as boarded',
      ticketId: booking.ticketId,
      status: booking.status
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
