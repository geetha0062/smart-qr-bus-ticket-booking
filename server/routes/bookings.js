const express = require('express');
const router = express.Router();
const QRCode = require('qrcode');
const Booking = require('../models/Booking');
const Schedule = require('../models/Schedule');
const Route = require('../models/Route');
const Bus = require('../models/Bus');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

// Helper to check segment overlap
// Booking overlaps if: max(reqStart, bookStart) < min(reqEnd, bookEnd)
const isSegmentOverlapping = (reqStart, reqEnd, bookStart, bookEnd) => {
  return Math.max(reqStart, bookStart) < Math.min(reqEnd, bookEnd);
};

// @route   GET /api/bookings/search
// @desc    Search buses by source, destination and travel date
router.get('/search', async (req, res) => {
  try {
    const { source, destination, date } = req.query;

    if (!source || !destination || !date) {
      return res.status(400).json({ message: 'Source, destination, and date are required' });
    }

    // 1. Find all routes that contain both stops in correct order (source sequence < destination sequence)
    const routes = await Route.find({});
    const matchingRouteIds = [];
    const routeSegments = {}; // Map routeId -> { sourceStop, destStop }

    routes.forEach(route => {
      const sourceStop = route.stops.find(s => s.stopName.toLowerCase().trim() === source.toLowerCase().trim());
      const destStop = route.stops.find(s => s.stopName.toLowerCase().trim() === destination.toLowerCase().trim());

      if (sourceStop && destStop && sourceStop.sequence < destStop.sequence) {
        matchingRouteIds.push(route._id);
        routeSegments[route._id.toString()] = {
          sourceStop,
          destStop
        };
      }
    });

    if (matchingRouteIds.length === 0) {
      return res.json([]); // No matching routes
    }

    // 2. Find active schedules on these matching routes
    const schedules = await Schedule.find({
      route: { $in: matchingRouteIds },
      isActive: true
    }).populate('bus').populate('route');

    // 3. For each schedule, calculate dynamic segment fare and available seats
    const results = [];

    for (const schedule of schedules) {
      const segments = routeSegments[schedule.route._id.toString()];
      const { sourceStop, destStop } = segments;

      // Distance calculation
      const distance = destStop.distanceFromStart - sourceStop.distanceFromStart;
      const fare = Math.round(distance * schedule.farePerKm);

      // Seat availability calculation
      const totalSeats = schedule.bus.totalSeats;

      // Find all active bookings for this schedule, date, and segment
      const activeBookings = await Booking.find({
        schedule: schedule._id,
        travelDate: date,
        status: { $in: ['Booked', 'Boarded'] }
      });

      // Calculate how many seats are occupied for this specific segment
      const occupiedSeats = new Set();
      activeBookings.forEach(booking => {
        if (isSegmentOverlapping(
          sourceStop.sequence,
          destStop.sequence,
          booking.sourceSequence,
          booking.destinationSequence
        )) {
          occupiedSeats.add(booking.seatNumber);
        }
      });

      const availableSeatsCount = totalSeats - occupiedSeats.size;

      results.push({
        scheduleId: schedule._id,
        bus: schedule.bus,
        route: schedule.route,
        departureTime: schedule.departureTime,
        arrivalTime: schedule.arrivalTime,
        sourceStop: sourceStop.stopName,
        destinationStop: destStop.stopName,
        sourceSequence: sourceStop.sequence,
        destinationSequence: destStop.sequence,
        distance,
        fare,
        availableSeatsCount,
        totalSeats
      });
    }

    res.json(results);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/bookings/seats
// @desc    Get seat layout and dynamic occupancy status for a segment
router.get('/seats', async (req, res) => {
  try {
    const { scheduleId, date, source, destination } = req.query;

    if (!scheduleId || !date || !source || !destination) {
      return res.status(400).json({ message: 'Missing parameters' });
    }

    const schedule = await Schedule.findById(scheduleId).populate('bus').populate('route');
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }

    const sourceStop = schedule.route.stops.find(s => s.stopName.toLowerCase().trim() === source.toLowerCase().trim());
    const destStop = schedule.route.stops.find(s => s.stopName.toLowerCase().trim() === destination.toLowerCase().trim());

    if (!sourceStop || !destStop || sourceStop.sequence >= destStop.sequence) {
      return res.status(400).json({ message: 'Invalid segment stops' });
    }

    // Get active bookings
    const activeBookings = await Booking.find({
      schedule: scheduleId,
      travelDate: date,
      status: { $in: ['Booked', 'Boarded'] }
    });

    const seatLayout = [];
    const totalSeats = schedule.bus.totalSeats;

    for (let seatNum = 1; seatNum <= totalSeats; seatNum++) {
      // Find if this seat is booked on any overlapping segment
      const overlappingBooking = activeBookings.find(booking => 
        booking.seatNumber === seatNum &&
        isSegmentOverlapping(
          sourceStop.sequence,
          destStop.sequence,
          booking.sourceSequence,
          booking.destinationSequence
        )
      );

      if (overlappingBooking) {
        seatLayout.push({
          seatNumber: seatNum,
          available: false,
          bookedFrom: overlappingBooking.sourceStop,
          bookedTo: overlappingBooking.destinationStop
        });
      } else {
        seatLayout.push({
          seatNumber: seatNum,
          available: true
        });
      }
    }

    res.json({
      scheduleId,
      date,
      sourceStop: sourceStop.stopName,
      destinationStop: destStop.stopName,
      seats: seatLayout
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/bookings/book
// @desc    Book a seat (creates QR code, saves booking, handles simulated Razorpay)
router.post('/book', protect, async (req, res) => {
  try {
    const { scheduleId, date, sourceStopName, destinationStopName, seatNumber, paymentId } = req.body;

    if (!scheduleId || !date || !sourceStopName || !destinationStopName || !seatNumber || !paymentId) {
      return res.status(400).json({ message: 'All booking fields are required' });
    }

    const schedule = await Schedule.findById(scheduleId).populate('bus').populate('route');
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }

    const sourceStop = schedule.route.stops.find(s => s.stopName.toLowerCase().trim() === sourceStopName.toLowerCase().trim());
    const destStop = schedule.route.stops.find(s => s.stopName.toLowerCase().trim() === destinationStopName.toLowerCase().trim());

    if (!sourceStop || !destStop || sourceStop.sequence >= destStop.sequence) {
      return res.status(400).json({ message: 'Invalid travel segment stops' });
    }

    // 1. Double check seat availability (Race Condition prevention)
    const existingOverlappingBooking = await Booking.findOne({
      schedule: scheduleId,
      travelDate: date,
      seatNumber: seatNumber,
      status: { $in: ['Booked', 'Boarded'] }
    });

    if (existingOverlappingBooking) {
      const overlap = isSegmentOverlapping(
        sourceStop.sequence,
        destStop.sequence,
        existingOverlappingBooking.sourceSequence,
        existingOverlappingBooking.destinationSequence
      );
      if (overlap) {
        return res.status(400).json({ message: `Seat ${seatNumber} is already booked from ${existingOverlappingBooking.sourceStop} to ${existingOverlappingBooking.destinationStop}` });
      }
    }

    // Calculate dynamic fare
    const distance = destStop.distanceFromStart - sourceStop.distanceFromStart;
    const fare = Math.round(distance * schedule.farePerKm);

    // Generate unique Ticket ID (e.g. QR-TKT-123456)
    const ticketId = 'QR-TKT-' + Math.random().toString(36).substr(2, 9).toUpperCase();

    // Create verification URL to embed in QR code
    // When scanned by a browser, it will land on the verification dashboard.
    // If the scanned dashboard has Conductor JWT, it shows healthcare info.
    const verificationUrl = `/verify-ticket/${ticketId}`;

    // Generate QR Code data (structured string/JSON for security and scanning convenience)
    const qrPayload = JSON.stringify({
      ticketId,
      passengerName: req.user.name,
      busNumber: schedule.bus.busNumber,
      source: sourceStop.stopName,
      destination: destStop.stopName,
      seatNumber,
      travelDate: date,
      verificationUrl
    });

    const qrCodeUrl = await QRCode.toDataURL(qrPayload);

    // Create the booking
    const booking = await Booking.create({
      ticketId,
      passenger: req.user._id,
      bus: schedule.bus._id,
      schedule: scheduleId,
      travelDate: date,
      sourceStop: sourceStop.stopName,
      destinationStop: destStop.stopName,
      sourceSequence: sourceStop.sequence,
      destinationSequence: destStop.sequence,
      seatNumber,
      fare,
      status: 'Booked',
      qrCodeUrl,
      paymentId
    });

    // Populate and return booking details
    const populatedBooking = await Booking.findById(booking._id)
      .populate('passenger', 'name email healthcareInfo')
      .populate('bus')
      .populate({
        path: 'schedule',
        populate: { path: 'route' }
      });

    res.status(201).json(populatedBooking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/bookings/my-bookings
// @desc    Get bookings of the logged-in passenger
router.get('/my-bookings', protect, async (req, res) => {
  try {
    const bookings = await Booking.find({ passenger: req.user._id })
      .populate('bus')
      .populate({
        path: 'schedule',
        populate: { path: 'route' }
      })
      .sort({ createdAt: -1 });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/bookings/cancel/:id
// @desc    Cancel a booking
router.post('/cancel/:id', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Ensure passenger owns the booking or user is admin
    if (booking.passenger.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to cancel this booking' });
    }

    if (booking.status === 'Cancelled') {
      return res.status(400).json({ message: 'Booking is already cancelled' });
    }

    if (booking.status === 'Boarded') {
      return res.status(400).json({ message: 'Cannot cancel a booking after boarding' });
    }

    booking.status = 'Cancelled';
    await booking.save();

    res.json({ message: 'Booking cancelled successfully', booking });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/bookings/analytics
// @desc    Get dashboard analytics (Admin only)
router.get('/analytics', protect, authorize('admin'), async (req, res) => {
  try {
    const totalBookings = await Booking.countDocuments({});
    
    // Active bookings
    const activeBookings = await Booking.find({ status: { $in: ['Booked', 'Boarded', 'Completed'] } })
      .populate('bus')
      .populate({
        path: 'schedule',
        populate: { path: 'route' }
      });

    const totalRevenue = activeBookings.reduce((sum, booking) => sum + booking.fare, 0);

    const busCount = await Bus.countDocuments({});
    const routeCount = await Route.countDocuments({});
    const scheduleCount = await Schedule.countDocuments({});
    const passengerCount = await User.countDocuments({ role: 'passenger' });

    // Route-wise stats
    const routeStats = {};
    activeBookings.forEach(booking => {
      const routeName = booking.schedule?.route?.name || `${booking.sourceStop} - ${booking.destinationStop}`;
      if (!routeStats[routeName]) {
        routeStats[routeName] = { bookings: 0, revenue: 0 };
      }
      routeStats[routeName].bookings += 1;
      routeStats[routeName].revenue += booking.fare;
    });

    const formattedRouteStats = Object.keys(routeStats).map(name => ({
      name,
      bookings: routeStats[name].bookings,
      revenue: routeStats[name].revenue
    }));

    // All bookings list for ledger
    const allBookings = await Booking.find({})
      .populate('passenger', 'name email')
      .populate('bus')
      .populate({
        path: 'schedule',
        populate: { path: 'route' }
      })
      .sort({ createdAt: -1 });

    res.json({
      summary: {
        totalBookings,
        activeBookings: activeBookings.length,
        totalRevenue,
        busCount,
        routeCount,
        scheduleCount,
        passengerCount
      },
      routeStats: formattedRouteStats,
      allBookings
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
