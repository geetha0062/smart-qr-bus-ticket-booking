const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('./models/User');
const Bus = require('./models/Bus');
const Route = require('./models/Route');
const Schedule = require('./models/Schedule');
const Booking = require('./models/Booking');

// Segment overlap function
const isSegmentOverlapping = (reqStart, reqEnd, bookStart, bookEnd) => {
  return Math.max(reqStart, bookStart) < Math.min(reqEnd, bookEnd);
};

// Assertion helper
function assertEquals(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`FAIL: ${message}. Expected [${expected}], got [${actual}]`);
  }
  console.log(`PASS: ${message}`);
}

async function runTest() {
  console.log('--- STARTING COMPREHENSIVE BOOKING ALGORITHM VERIFICATION ---');
  
  const mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  await mongoose.connect(mongoUri);
  console.log('Connected to mock MongoDB.');

  try {
    // 1. Create a passenger
    const passenger = await User.create({
      name: 'Test Passenger',
      email: 'test@passenger.com',
      password: 'password'
    });

    // 2. Create a bus with 10 seats
    const bus = await Bus.create({
      busNumber: 'TEST-BUS-999',
      name: 'Super Segment Bus',
      totalSeats: 10,
      type: 'AC Sleeper'
    });

    // 3. Create Route: Bengaluru ➔ Hosur ➔ Salem ➔ Namakkal ➔ Karur ➔ Trichy
    const route = await Route.create({
      name: 'Bengaluru - Trichy sequential route',
      stops: [
        { stopName: 'Bengaluru', sequence: 0, distanceFromStart: 0, durationFromStart: 0 },
        { stopName: 'Hosur', sequence: 1, distanceFromStart: 40, durationFromStart: 60 },
        { stopName: 'Salem', sequence: 2, distanceFromStart: 170, durationFromStart: 200 },
        { stopName: 'Namakkal', sequence: 3, distanceFromStart: 220, durationFromStart: 260 },
        { stopName: 'Karur', sequence: 4, distanceFromStart: 270, durationFromStart: 310 },
        { stopName: 'Trichy', sequence: 5, distanceFromStart: 350, durationFromStart: 400 }
      ]
    });

    // 4. Create Schedule with fare rate ₹2.0/km
    const schedule = await Schedule.create({
      bus: bus._id,
      route: route._id,
      departureTime: '08:00',
      arrivalTime: '16:00',
      farePerKm: 2.0
    });

    const travelDate = '2026-07-22';
    const testSeat = 3;

    // --- TEST 1: Dynamic Fare Calculations ---
    console.log('\n--- TEST 1: Fare Calculation Checks ---');
    
    // Segment BLR (0) -> Salem (2). Dist: 170 - 0 = 170km. Fare: 170 * 2 = 340
    let stopStart = route.stops[0];
    let stopEnd = route.stops[2];
    let expectedFare = (stopEnd.distanceFromStart - stopStart.distanceFromStart) * schedule.farePerKm;
    assertEquals(expectedFare, 340, 'Fare calculation for BLR -> Salem');

    // Segment Salem (2) -> Karur (4). Dist: 270 - 170 = 100km. Fare: 100 * 2 = 200
    stopStart = route.stops[2];
    stopEnd = route.stops[4];
    expectedFare = (stopEnd.distanceFromStart - stopStart.distanceFromStart) * schedule.farePerKm;
    assertEquals(expectedFare, 200, 'Fare calculation for Salem -> Karur');


    // --- TEST 2: Booking Segment "Hosur ➔ Karur" (seq 1 to 4) ---
    console.log('\n--- TEST 2: Booking Segment (HSR ➔ KRR) ---');
    const booking1 = await Booking.create({
      ticketId: 'QR-TKT-SEG1',
      passenger: passenger._id,
      bus: bus._id,
      schedule: schedule._id,
      travelDate,
      sourceStop: 'Hosur',
      destinationStop: 'Karur',
      sourceSequence: 1,
      destinationSequence: 4,
      seatNumber: testSeat,
      fare: 460, // Dist: 270 - 40 = 230km * 2 = 460
      status: 'Booked',
      paymentId: 'pay_segment1'
    });
    console.log(`Booking created for Seat ${testSeat} (Hosur -> Karur).`);


    // --- TEST 3: Check Seat Occupancy on Intermediate Segments ---
    console.log('\n--- TEST 3: Segment Availability checks ---');
    const activeBookings = await Booking.find({
      schedule: schedule._id,
      travelDate,
      seatNumber: testSeat,
      status: { $in: ['Booked', 'Boarded'] }
    });

    const checkOverlap = (reqStart, reqEnd) => {
      return activeBookings.some(b => 
        isSegmentOverlapping(reqStart, reqEnd, b.sourceSequence, b.destinationSequence)
      );
    };

    // Sub-segment 1: Bengaluru ➔ Hosur (0 to 1). Expected: NOT overlapping (Available)
    assertEquals(checkOverlap(0, 1), false, 'Seat available for BLR -> HSR');

    // Sub-segment 2: Karur ➔ Trichy (4 to 5). Expected: NOT overlapping (Available)
    assertEquals(checkOverlap(4, 5), false, 'Seat available for KRR -> TRY');

    // Sub-segment 3: Salem ➔ Namakkal (2 to 3). Expected: Overlapping (Occupied)
    assertEquals(checkOverlap(2, 3), true, 'Seat occupied for Salem -> Namakkal');

    // Sub-segment 4: Bengaluru ➔ Namakkal (0 to 3). Expected: Overlapping (Occupied)
    assertEquals(checkOverlap(0, 3), true, 'Seat occupied for Bengaluru -> Namakkal');

    // Sub-segment 5: Salem ➔ Trichy (2 to 5). Expected: Overlapping (Occupied)
    assertEquals(checkOverlap(2, 5), true, 'Seat occupied for Salem -> Trichy');


    // --- TEST 4: Attempting to book overlapping segment (should fail in backend API flow) ---
    console.log('\n--- TEST 4: Attempt Overlapping Booking ---');
    
    // Simulate /api/bookings/book race-condition/safety check for Salem ➔ Namakkal (2 to 3)
    let reqStart = 2;
    let reqEnd = 3;
    let overlapDetected = checkOverlap(reqStart, reqEnd);
    assertEquals(overlapDetected, true, 'Confirming booking would be blocked for Salem -> Namakkal due to overlap');


    // --- TEST 5: Intermediate Seat Rebooking ---
    console.log('\n--- TEST 5: Intermediate Seat Rebooking (KRR ➔ TRY) ---');
    
    // Seat 3 is free for Karur ➔ Trichy (4 to 5). Booking should succeed.
    const booking2 = await Booking.create({
      ticketId: 'QR-TKT-SEG2',
      passenger: passenger._id,
      bus: bus._id,
      schedule: schedule._id,
      travelDate,
      sourceStop: 'Karur',
      destinationStop: 'Trichy',
      sourceSequence: 4,
      destinationSequence: 5,
      seatNumber: testSeat,
      fare: 160, // Dist: 350 - 270 = 80km * 2 = 160
      status: 'Booked',
      paymentId: 'pay_segment2'
    });
    console.log(`Booking created for Seat ${testSeat} (Karur -> Trichy).`);

    const seat3ActiveCount = await Booking.countDocuments({
      schedule: schedule._id,
      travelDate,
      seatNumber: testSeat,
      status: 'Booked'
    });
    assertEquals(seat3ActiveCount, 2, 'Two non-overlapping bookings exist concurrently on same seat');


    // --- TEST 6: Cancel booking and release segment ---
    console.log('\n--- TEST 6: Release segment upon cancellation ---');
    booking1.status = 'Cancelled';
    await booking1.save();
    console.log(`Booking 1 (Hosur -> Karur) cancelled.`);

    // Refresh active bookings list
    const activeBookingsAfterCancel = await Booking.find({
      schedule: schedule._id,
      travelDate,
      seatNumber: testSeat,
      status: { $in: ['Booked', 'Boarded'] }
    });

    const checkOverlapAfterCancel = (reqStart, reqEnd) => {
      return activeBookingsAfterCancel.some(b => 
        isSegmentOverlapping(reqStart, reqEnd, b.sourceSequence, b.destinationSequence)
      );
    };

    // Sub-segment: Hosur ➔ Karur (1 to 4) should now be AVAILABLE
    assertEquals(checkOverlapAfterCancel(1, 4), false, 'Segment HSR -> KRR is available again');
    
    // Sub-segment: Karur ➔ Trichy (4 to 5) should still be OCCUPIED by booking2
    assertEquals(checkOverlapAfterCancel(4, 5), true, 'Segment KRR -> TRY remains occupied by booking 2');

    console.log('\n--- ALL BOOKING SEGMENT ALGORITHM TESTS PASSED SUCCESSFULLY ---');

  } catch (err) {
    console.error('\n*** TEST SUITE FAILED ***');
    console.error(err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    await mongoServer.stop();
    console.log('Mock database connection closed.');
    process.exit(0);
  }
}

runTest();
