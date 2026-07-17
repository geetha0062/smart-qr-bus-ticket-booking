const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes Imports
const authRoutes = require('./routes/auth');
const busRoutes = require('./routes/buses');
const routeRoutes = require('./routes/routes');
const scheduleRoutes = require('./routes/schedules');
const bookingRoutes = require('./routes/bookings');
const conductorRoutes = require('./routes/conductor');

// Register API Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin/buses', busRoutes);
app.use('/api/admin/routes', routeRoutes);
app.use('/api/admin/schedules', scheduleRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/conductor', conductorRoutes);

// Root route
app.get('/', (req, res) => {
  res.json({ message: 'Smart QR Bus Ticket Booking System API is running...' });
});

// Database Connection & Optional Memory Server Start
const connectDB = async () => {
  try {
    let mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
      console.log('No MONGODB_URI found in environment. Starting in-memory MongoDB server...');
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mongoServer = await MongoMemoryServer.create();
      mongoUri = mongoServer.getUri();
      console.log(`In-memory MongoDB server started at: ${mongoUri}`);
    }

    await mongoose.connect(mongoUri);
    console.log('MongoDB connected successfully.');

    // Seed data
    await seedData();
  } catch (error) {
    console.error('Database connection failed:', error.message);
    process.exit(1);
  }
};

// Seed Demo Data
const seedData = async () => {
  try {
    const User = require('./models/User');
    const Bus = require('./models/Bus');
    const Route = require('./models/Route');
    const Schedule = require('./models/Schedule');
    const Booking = require('./models/Booking');

    // 1. Seed Users if empty
    const userCount = await User.countDocuments({});
    if (userCount === 0) {
      console.log('Seeding demo users...');
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('password123', salt);

      // Create Admin
      await User.create({
        name: 'System Admin',
        email: 'admin@test.com',
        password: hashedPassword,
        role: 'admin'
      });

      // Create Conductor
      await User.create({
        name: 'Conductor Rajesh',
        email: 'conductor@test.com',
        password: hashedPassword,
        role: 'conductor'
      });

      // Create Passengers
      await User.create({
        name: 'Rahul Kumar',
        email: 'passenger@test.com',
        password: hashedPassword,
        role: 'passenger',
        healthcareInfo: {
          bloodGroup: 'O+',
          emergencyContactName: 'Sanjay Kumar (Father)',
          emergencyContactPhone: '+91 9876543210',
          allergies: 'Peanuts, Penicillin',
          medicalConditions: 'Asthma'
        }
      });

      await User.create({
        name: 'Priya Sharma',
        email: 'priya@test.com',
        password: hashedPassword,
        role: 'passenger',
        healthcareInfo: {
          bloodGroup: 'A-',
          emergencyContactName: 'Anita Sharma (Mother)',
          emergencyContactPhone: '+91 9123456789',
          allergies: 'None',
          medicalConditions: 'None'
        }
      });
      console.log('Demo users seeded.');
    }

    // 2. Seed Buses if empty
    const busCount = await Bus.countDocuments({});
    let seededBuses = [];
    if (busCount === 0) {
      console.log('Seeding demo buses...');
      const bus1 = await Bus.create({
        busNumber: 'KA-01-MJ-1234',
        name: 'Airavat Club Class',
        totalSeats: 40,
        type: 'AC Sleeper'
      });
      const bus2 = await Bus.create({
        busNumber: 'TN-30-BB-5678',
        name: 'Express Rider',
        totalSeats: 40,
        type: 'Non-AC Seater'
      });
      const bus3 = await Bus.create({
        busNumber: 'KA-03-FA-9999',
        name: 'Rajahamsa Executive',
        totalSeats: 40,
        type: 'AC Seater'
      });
      seededBuses = [bus1, bus2, bus3];
      console.log('Demo buses seeded.');
    } else {
      seededBuses = await Bus.find({});
    }

    // 3. Seed Routes if empty
    const routeCount = await Route.countDocuments({});
    let seededRoutes = [];
    if (routeCount === 0) {
      console.log('Seeding demo routes...');
      
      // Route 1: Bengaluru to Trichy via Hosur, Salem, Namakkal, Karur
      const route1 = await Route.create({
        name: 'Bengaluru - Trichy Express',
        stops: [
          { stopName: 'Bengaluru', sequence: 0, distanceFromStart: 0, durationFromStart: 0 },
          { stopName: 'Hosur', sequence: 1, distanceFromStart: 40, durationFromStart: 60 },
          { stopName: 'Salem', sequence: 2, distanceFromStart: 170, durationFromStart: 200 },
          { stopName: 'Namakkal', sequence: 3, distanceFromStart: 220, durationFromStart: 260 },
          { stopName: 'Karur', sequence: 4, distanceFromStart: 270, durationFromStart: 310 },
          { stopName: 'Trichy', sequence: 5, distanceFromStart: 350, durationFromStart: 400 }
        ]
      });

      // Route 2: Chennai to Madurai via Villupuram and Trichy
      const route2 = await Route.create({
        name: 'Chennai - Madurai Highway Route',
        stops: [
          { stopName: 'Chennai', sequence: 0, distanceFromStart: 0, durationFromStart: 0 },
          { stopName: 'Villupuram', sequence: 1, distanceFromStart: 170, durationFromStart: 180 },
          { stopName: 'Trichy', sequence: 2, distanceFromStart: 330, durationFromStart: 360 },
          { stopName: 'Madurai', sequence: 3, distanceFromStart: 460, durationFromStart: 500 }
        ]
      });

      seededRoutes = [route1, route2];
      console.log('Demo routes seeded.');
    } else {
      seededRoutes = await Route.find({});
    }

    // 4. Seed Schedules if empty
    const scheduleCount = await Schedule.countDocuments({});
    if (scheduleCount === 0 && seededBuses.length >= 2 && seededRoutes.length >= 2) {
      console.log('Seeding demo schedules...');
      
      // Schedule 1: Bengaluru - Trichy (AC Sleeper)
      await Schedule.create({
        bus: seededBuses[0]._id,
        route: seededRoutes[0]._id,
        departureTime: '06:00',
        arrivalTime: '12:40',
        farePerKm: 2.5
      });

      // Schedule 2: Bengaluru - Trichy (Non-AC Seater)
      await Schedule.create({
        bus: seededBuses[1]._id,
        route: seededRoutes[0]._id,
        departureTime: '13:00',
        arrivalTime: '19:40',
        farePerKm: 1.5
      });

      // Schedule 3: Chennai - Madurai (AC Seater)
      await Schedule.create({
        bus: seededBuses[2]._id,
        route: seededRoutes[1]._id,
        departureTime: '21:00',
        arrivalTime: '05:20',
        farePerKm: 2.0
      });

      console.log('Demo schedules seeded.');
    }

  } catch (error) {
    console.error('Error seeding data:', error.message);
  }
};

// Start Server after connecting to DB
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});
