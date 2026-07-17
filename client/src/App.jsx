import React, { useState, useEffect, useRef } from 'react';
import { 
  Bus as BusIcon, 
  MapPin, 
  Calendar, 
  User as UserIcon, 
  BookOpen, 
  Search, 
  LogOut, 
  LogIn, 
  UserPlus, 
  Lock, 
  ShieldAlert, 
  CheckCircle, 
  XCircle, 
  CreditCard, 
  FileText, 
  Download, 
  Activity, 
  Plus, 
  Trash, 
  TrendingUp, 
  DollarSign, 
  Users, 
  Layers, 
  Navigation,
  Check,
  RefreshCw,
  QrCode,
  FileSpreadsheet
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Html5QrcodeScanner } from 'html5-qrcode';

const API_BASE = 'http://localhost:5000/api';

export default function App() {
  // Navigation & Auth States
  const [currentTab, setCurrentTab] = useState('search');
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')) || null);
  const [toasts, setToasts] = useState([]);

  // Auth Forms
  const [authMode, setAuthMode] = useState('login'); // login | register
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState('passenger');
  const [regBlood, setRegBlood] = useState('');
  const [regContactName, setRegContactName] = useState('');
  const [regContactPhone, setRegContactPhone] = useState('');
  const [regAllergies, setRegAllergies] = useState('');
  const [regConditions, setRegConditions] = useState('');

  // Profile Form
  const [profName, setProfName] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profBlood, setProfBlood] = useState('');
  const [profContactName, setProfContactName] = useState('');
  const [profContactPhone, setProfContactPhone] = useState('');
  const [profAllergies, setProfAllergies] = useState('');
  const [profConditions, setProfConditions] = useState('');

  // Passenger Search & Booking States
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [travelDate, setTravelDate] = useState(new Date().toISOString().split('T')[0]);
  const [schedules, setSchedules] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [suggestedStops, setSuggestedStops] = useState([]);
  const [activeInput, setActiveInput] = useState(''); // 'source' | 'destination'
  const [allStopsList, setAllStopsList] = useState([]);
  
  // Seat Selector Grid States
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [loadingSeats, setLoadingSeats] = useState(false);

  // Payment checkout modal state
  const [showCheckout, setShowCheckout] = useState(false);
  const [simulatedPaymentMode, setSimulatedPaymentMode] = useState('card');
  const [bookedTicket, setBookedTicket] = useState(null);

  // Passenger Bookings list
  const [myBookings, setMyBookings] = useState([]);

  // Conductor Scanner States
  const [scannedTicket, setScannedTicket] = useState(null);
  const [manualTicketId, setManualTicketId] = useState('');
  const [scannerError, setScannerError] = useState('');
  const [scannerActive, setScannerActive] = useState(false);
  const scannerRef = useRef(null);

  // Admin Dashboard States
  const [adminTab, setAdminTab] = useState('analytics'); // analytics | buses | routes | schedules | bookings
  const [adminAnalytics, setAdminAnalytics] = useState(null);
  const [adminBuses, setAdminBuses] = useState([]);
  const [adminRoutes, setAdminRoutes] = useState([]);
  const [adminSchedules, setAdminSchedules] = useState([]);

  // Admin Form fields
  const [busNum, setBusNum] = useState('');
  const [busName, setBusName] = useState('');
  const [busCapacity, setBusCapacity] = useState(40);
  const [busType, setBusType] = useState('AC Sleeper');

  const [routeName, setRouteName] = useState('');
  const [routeStops, setRouteStops] = useState([
    { stopName: '', sequence: 0, distanceFromStart: 0, durationFromStart: 0 },
    { stopName: '', sequence: 1, distanceFromStart: 100, durationFromStart: 120 }
  ]);

  const [schedBusId, setSchedBusId] = useState('');
  const [schedRouteId, setSchedRouteId] = useState('');
  const [schedDep, setSchedDep] = useState('08:00');
  const [schedArr, setSchedArr] = useState('12:00');
  const [schedFare, setSchedFare] = useState(2.0);

  // Global Toast function
  const addToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Helper fetch request
  const apiFetch = async (endpoint, options = {}) => {
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || 'Something went wrong');
    }
    return data;
  };

  // On mount: fetch autocomplete suggestions and load initial states
  useEffect(() => {
    fetchStops();
    if (token) {
      loadProfileData();
    }
  }, [token]);

  const loadProfileData = () => {
    apiFetch('/auth/profile')
      .then(data => {
        setUser(data);
        localStorage.setItem('user', JSON.stringify(data));
        // Fill profile form fields
        setProfName(data.name);
        setProfEmail(data.email);
        setProfBlood(data.healthcareInfo?.bloodGroup || '');
        setProfContactName(data.healthcareInfo?.emergencyContactName || '');
        setProfContactPhone(data.healthcareInfo?.emergencyContactPhone || '');
        setProfAllergies(data.healthcareInfo?.allergies || '');
        setProfConditions(data.healthcareInfo?.medicalConditions || '');
      })
      .catch(err => {
        console.error('Profile fetch failed:', err.message);
        logout();
      });
  };

  const fetchStops = async () => {
    try {
      const routes = await apiFetch('/admin/routes');
      const stops = new Set();
      routes.forEach(r => {
        r.stops.forEach(s => stops.add(s.stopName));
      });
      setAllStopsList(Array.from(stops));
    } catch (err) {
      console.log('Error fetching stops list:', err.message);
    }
  };

  // Auto-suggest matches
  useEffect(() => {
    const val = activeInput === 'source' ? source : destination;
    if (!val) {
      setSuggestedStops([]);
      return;
    }
    const matches = allStopsList.filter(s => 
      s.toLowerCase().includes(val.toLowerCase()) && 
      s.toLowerCase() !== val.toLowerCase()
    );
    setSuggestedStops(matches.slice(0, 5));
  }, [source, destination, activeInput, allStopsList]);

  // Auth Operations
  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword })
      });
      setToken(data.token);
      setUser(data);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data));
      addToast(`Welcome back, ${data.name}!`);
      setLoginEmail('');
      setLoginPassword('');
      setCurrentTab('search');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: regName,
        email: regEmail,
        password: regPassword,
        role: regRole,
        healthcareInfo: {
          bloodGroup: regBlood,
          emergencyContactName: regContactName,
          emergencyContactPhone: regContactPhone,
          allergies: regAllergies,
          medicalConditions: regConditions
        }
      };
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setToken(data.token);
      setUser(data);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data));
      addToast(`Account created successfully! Welcome, ${data.name}.`);
      setRegName('');
      setRegEmail('');
      setRegPassword('');
      setRegBlood('');
      setRegContactName('');
      setRegContactPhone('');
      setRegAllergies('');
      setRegConditions('');
      setCurrentTab('search');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: profName,
        email: profEmail,
        healthcareInfo: {
          bloodGroup: profBlood,
          emergencyContactName: profContactName,
          emergencyContactPhone: profContactPhone,
          allergies: profAllergies,
          medicalConditions: profConditions
        }
      };
      const data = await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      setUser(data);
      localStorage.setItem('user', JSON.stringify(data));
      addToast('Profile and emergency healthcare info updated successfully.');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const logout = () => {
    setToken('');
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    addToast('Logged out successfully.');
    setCurrentTab('search');
  };

  // Bus Search Operations
  const handleSearchBuses = async (e) => {
    e.preventDefault();
    if (!source || !destination) {
      addToast('Please enter both source and destination stops.', 'error');
      return;
    }
    try {
      const data = await apiFetch(`/bookings/search?source=${encodeURIComponent(source)}&destination=${encodeURIComponent(destination)}&date=${travelDate}`);
      setSchedules(data);
      setHasSearched(true);
      setSelectedSchedule(null);
      setSelectedSeat(null);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  // Load Bus Seats for layout
  const handleViewSeats = async (schedule) => {
    setSelectedSchedule(schedule);
    setSelectedSeat(null);
    setLoadingSeats(true);
    try {
      const data = await apiFetch(`/bookings/seats?scheduleId=${schedule.scheduleId}&date=${travelDate}&source=${encodeURIComponent(source)}&destination=${encodeURIComponent(destination)}`);
      setSeats(data.seats);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoadingSeats(false);
    }
  };

  // Process Booking with Simulated Razorpay Checkout
  const handleInitiateBooking = () => {
    if (!token) {
      addToast('Please register or log in to book tickets.', 'error');
      setAuthMode('login');
      setCurrentTab('auth');
      return;
    }
    if (!selectedSeat) {
      addToast('Please select a seat from the bus layout.', 'error');
      return;
    }
    setShowCheckout(true);
  };

  const handleSimulatePayment = async () => {
    try {
      // Generate a mock payment transaction ID
      const paymentId = 'pay_mock_' + Math.random().toString(36).substr(2, 9).toUpperCase();
      
      const payload = {
        scheduleId: selectedSchedule.scheduleId,
        date: travelDate,
        sourceStopName: selectedSchedule.sourceStop,
        destinationStopName: selectedSchedule.destinationStop,
        seatNumber: selectedSeat,
        paymentId
      };

      const ticket = await apiFetch('/bookings/book', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      // Success actions
      setBookedTicket(ticket);
      setShowCheckout(false);
      setSelectedSchedule(null);
      setSelectedSeat(null);
      setSchedules([]);
      setHasSearched(false);
      setSource('');
      setDestination('');
      
      // Trigger canvas-confetti burst
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.6 }
      });
      
      addToast(`Booking confirmed successfully! Ticket ID: ${ticket.ticketId}`);
      setCurrentTab('ticket');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  // Passenger My Bookings load
  const loadMyBookings = async () => {
    try {
      const data = await apiFetch('/bookings/my-bookings');
      setMyBookings(data);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this booking? This action is irreversible.')) {
      return;
    }
    try {
      const res = await apiFetch(`/bookings/cancel/${bookingId}`, { method: 'POST' });
      addToast(res.message);
      loadMyBookings();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  // Conductor Scanner functions
  const startCameraScanner = () => {
    setScannerActive(true);
    setScannerError('');
    setScannedTicket(null);
    
    // Slight delay to ensure div is rendered
    setTimeout(() => {
      const scanner = new Html5QrcodeScanner("reader", { 
        fps: 10, 
        qrbox: { width: 250, height: 250 } 
      }, false);

      scannerRef.current = scanner;

      scanner.render(
        async (decodedText) => {
          try {
            // Decoded QR contains verification URL or JSON string
            let ticketId = decodedText;
            if (decodedText.startsWith('{')) {
              const parsed = JSON.parse(decodedText);
              ticketId = parsed.ticketId;
            } else if (decodedText.includes('/verify-ticket/')) {
              ticketId = decodedText.split('/verify-ticket/')[1];
            }
            
            scanner.clear();
            setScannerActive(false);
            handleVerifyTicket(ticketId);
          } catch (e) {
            setScannerError('Invalid QR format parsed: ' + decodedText);
            scanner.clear();
            setScannerActive(false);
          }
        },
        (error) => {
          // Silent scan error
        }
      );
    }, 300);
  };

  const stopCameraScanner = () => {
    if (scannerRef.current) {
      scannerRef.current.clear();
    }
    setScannerActive(false);
  };

  const handleVerifyTicket = async (ticketId) => {
    try {
      const ticket = await apiFetch(`/conductor/verify-ticket/${ticketId}`);
      setScannedTicket(ticket);
      setScannerError('');
    } catch (err) {
      addToast(err.message, 'error');
      setScannerError(err.message);
      setScannedTicket(null);
    }
  };

  const handleBoardPassenger = async (ticketId) => {
    try {
      const res = await apiFetch(`/conductor/board/${ticketId}`, { method: 'POST' });
      addToast(res.message);
      handleVerifyTicket(ticketId); // Refresh details
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  // Admin Dashboard fetch
  const loadAdminDashboard = async () => {
    try {
      const analyticsData = await apiFetch('/bookings/analytics');
      setAdminAnalytics(analyticsData);

      const busesData = await apiFetch('/admin/buses');
      setAdminBuses(busesData);

      const routesData = await apiFetch('/admin/routes');
      setAdminRoutes(routesData);

      const schedulesData = await apiFetch('/admin/schedules');
      setAdminSchedules(schedulesData);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  // Admin CRUD: Buses
  const handleAddBus = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/buses', {
        method: 'POST',
        body: JSON.stringify({ busNumber: busNum, name: busName, totalSeats: busCapacity, type: busType })
      });
      addToast('Bus added successfully.');
      setBusNum('');
      setBusName('');
      loadAdminDashboard();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDeleteBus = async (id) => {
    if (!window.confirm('Delete this bus?')) return;
    try {
      await apiFetch(`/admin/buses/${id}`, { method: 'DELETE' });
      addToast('Bus removed successfully.');
      loadAdminDashboard();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  // Admin CRUD: Routes
  const handleAddRoute = async (e) => {
    e.preventDefault();
    // Validate sequences
    const cleanedStops = routeStops.map((s, idx) => ({
      ...s,
      sequence: idx,
      distanceFromStart: Number(s.distanceFromStart),
      durationFromStart: Number(s.durationFromStart)
    }));

    try {
      await apiFetch('/admin/routes', {
        method: 'POST',
        body: JSON.stringify({ name: routeName, stops: cleanedStops })
      });
      addToast('Route added successfully.');
      setRouteName('');
      setRouteStops([
        { stopName: '', sequence: 0, distanceFromStart: 0, durationFromStart: 0 },
        { stopName: '', sequence: 1, distanceFromStart: 100, durationFromStart: 120 }
      ]);
      loadAdminDashboard();
      fetchStops();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleAddStopToForm = () => {
    const nextSeq = routeStops.length;
    setRouteStops([...routeStops, { stopName: '', sequence: nextSeq, distanceFromStart: 0, durationFromStart: 0 }]);
  };

  const handleRemoveStopFromForm = (index) => {
    if (routeStops.length <= 2) {
      addToast('A route must have at least 2 stops.', 'error');
      return;
    }
    const updated = routeStops.filter((_, idx) => idx !== index).map((s, i) => ({ ...s, sequence: i }));
    setRouteStops(updated);
  };

  const handleUpdateStopInForm = (index, field, value) => {
    const updated = [...routeStops];
    updated[index][field] = value;
    setRouteStops(updated);
  };

  const handleDeleteRoute = async (id) => {
    if (!window.confirm('Delete this route?')) return;
    try {
      await apiFetch(`/admin/routes/${id}`, { method: 'DELETE' });
      addToast('Route removed.');
      loadAdminDashboard();
      fetchStops();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  // Admin CRUD: Schedules
  const handleAddSchedule = async (e) => {
    e.preventDefault();
    if (!schedBusId || !schedRouteId) {
      addToast('Please select a bus and a route.', 'error');
      return;
    }
    try {
      await apiFetch('/admin/schedules', {
        method: 'POST',
        body: JSON.stringify({
          bus: schedBusId,
          route: schedRouteId,
          departureTime: schedDep,
          arrivalTime: schedArr,
          farePerKm: Number(schedFare)
        })
      });
      addToast('Schedule added successfully.');
      loadAdminDashboard();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDeleteSchedule = async (id) => {
    if (!window.confirm('Delete this schedule?')) return;
    try {
      await apiFetch(`/admin/schedules/${id}`, { method: 'DELETE' });
      addToast('Schedule removed.');
      loadAdminDashboard();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  // CSV Booking report export
  const exportToCSV = () => {
    if (!adminAnalytics || !adminAnalytics.allBookings.length) {
      addToast('No bookings available to export.', 'error');
      return;
    }

    const headers = ['Ticket ID', 'Passenger', 'Email', 'Bus Number', 'Route Segment', 'Seat', 'Date', 'Fare', 'Status'];
    const rows = adminAnalytics.allBookings.map(b => [
      b.ticketId,
      b.passenger?.name || 'Deleted User',
      b.passenger?.email || '',
      b.bus?.busNumber || '',
      `${b.sourceStop} -> ${b.destinationStop}`,
      b.seatNumber,
      b.travelDate,
      b.fare,
      b.status
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${val}"`).join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `booking_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addToast('CSV Booking report downloaded successfully.');
  };

  // Load appropriate data when tab changes
  useEffect(() => {
    if (currentTab === 'bookings' && token) {
      loadMyBookings();
    }
    if (currentTab === 'admin' && token && user?.role === 'admin') {
      loadAdminDashboard();
    }
  }, [currentTab]);

  return (
    <div className="app-container">
      {/* Toast container */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'success' && <CheckCircle size={18} />}
            {t.type === 'error' && <XCircle size={18} />}
            {t.type === 'info' && <Activity size={18} />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      {/* Navigation bar */}
      <nav className="navbar">
        <div className="nav-brand" onClick={() => setCurrentTab('search')}>
          <div className="nav-logo">
            <BusIcon size={28} />
          </div>
          <span>Antigravity QR Bus</span>
        </div>

        <ul className="nav-menu">
          <li className={`nav-item ${currentTab === 'search' ? 'active' : ''}`} onClick={() => setCurrentTab('search')}>
            <Search size={18} /> Search Buses
          </li>
          {token && (
            <li className={`nav-item ${currentTab === 'bookings' ? 'active' : ''}`} onClick={() => { setCurrentTab('bookings'); }}>
              <BookOpen size={18} /> My Bookings
            </li>
          )}
          <li className={`nav-item ${currentTab === 'conductor' ? 'active' : ''}`} onClick={() => setCurrentTab('conductor')}>
            <QrCode size={18} /> Conductor Scanner
          </li>
          {token && user?.role === 'admin' && (
            <li className={`nav-item ${currentTab === 'admin' ? 'active' : ''}`} onClick={() => setCurrentTab('admin')}>
              <Layers size={18} /> Admin Panel
            </li>
          )}
          {token && (
            <li className={`nav-item ${currentTab === 'profile' ? 'active' : ''}`} onClick={() => setCurrentTab('profile')}>
              <UserIcon size={18} /> Profile & Health
            </li>
          )}
        </ul>

        <div className="nav-actions">
          {token ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Hello, <strong style={{ color: '#fff' }}>{user?.name}</strong> 
                <span className="badge badge-primary" style={{ marginLeft: '6px' }}>{user?.role}</span>
              </span>
              <button className="btn btn-outline" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }} onClick={logout}>
                <LogOut size={14} /> Logout
              </button>
            </div>
          ) : (
            <button className="btn btn-primary" style={{ padding: '0.5rem 1.2rem' }} onClick={() => { setAuthMode('login'); setCurrentTab('auth'); }}>
              <LogIn size={16} /> Login / Register
            </button>
          )}
        </div>
      </nav>

      {/* Main content body */}
      <main className="main-content">
        
        {/* VIEW: Search Buses & Book */}
        {currentTab === 'search' && (
          <div>
            <div className="card" style={{ marginBottom: '2.5rem' }}>
              <h2 className="card-title">
                <Search size={22} color="var(--primary)" /> Find Your Journey
              </h2>
              <form onSubmit={handleSearchBuses} className="search-grid">
                <div className="form-group suggestions-container" style={{ margin: 0 }}>
                  <label className="form-label">SOURCE STOP</label>
                  <div style={{ position: 'relative' }}>
                    <MapPin size={16} style={{ position: 'absolute', left: '1rem', top: '1rem', color: 'var(--text-dark)' }} />
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="e.g. Bengaluru" 
                      style={{ paddingLeft: '2.5rem' }}
                      value={source}
                      onChange={(e) => { setSource(e.target.value); setActiveInput('source'); }}
                      onFocus={() => setActiveInput('source')}
                    />
                  </div>
                  {activeInput === 'source' && suggestedStops.length > 0 && (
                    <ul className="suggestions-list">
                      {suggestedStops.map(stop => (
                        <li key={stop} className="suggestion-item" onClick={() => { setSource(stop); setSuggestedStops([]); }}>
                          {stop}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="form-group suggestions-container" style={{ margin: 0 }}>
                  <label className="form-label">DESTINATION STOP</label>
                  <div style={{ position: 'relative' }}>
                    <MapPin size={16} style={{ position: 'absolute', left: '1rem', top: '1rem', color: 'var(--text-dark)' }} />
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="e.g. Trichy" 
                      style={{ paddingLeft: '2.5rem' }}
                      value={destination}
                      onChange={(e) => { setDestination(e.target.value); setActiveInput('destination'); }}
                      onFocus={() => setActiveInput('destination')}
                    />
                  </div>
                  {activeInput === 'destination' && suggestedStops.length > 0 && (
                    <ul className="suggestions-list">
                      {suggestedStops.map(stop => (
                        <li key={stop} className="suggestion-item" onClick={() => { setDestination(stop); setSuggestedStops([]); }}>
                          {stop}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">TRAVEL DATE</label>
                  <div style={{ position: 'relative' }}>
                    <Calendar size={16} style={{ position: 'absolute', left: '1rem', top: '1rem', color: 'var(--text-dark)' }} />
                    <input 
                      type="date" 
                      className="form-control" 
                      style={{ paddingLeft: '2.5rem' }}
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                    />
                  </div>
                </div>

                <button type="submit" className="btn btn-primary btn-search" style={{ height: '46px' }}>
                  Search Buses
                </button>
              </form>
            </div>

            {/* Results Grid */}
            {hasSearched && (
              <div>
                <h3 style={{ marginBottom: '1.25rem', fontSize: '1.25rem' }}>
                  Available Buses ({schedules.length}) on {travelDate}
                </h3>
                
                {schedules.length === 0 ? (
                  <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                    <p style={{ color: 'var(--text-muted)' }}>No direct schedules found matching "{source}" to "{destination}" on this date.</p>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-dark)', marginTop: '0.5rem' }}>Hint: Try searching from "Bengaluru" to "Trichy" or "Chennai" to "Madurai".</p>
                  </div>
                ) : (
                  schedules.map(sched => (
                    <div key={sched.scheduleId} className="card schedule-card" style={{ borderLeft: selectedSchedule?.scheduleId === sched.scheduleId ? '4px solid var(--primary)' : '1px solid var(--border-color)' }}>
                      <div className="schedule-bus-info">
                        <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <BusIcon size={18} color="var(--primary)" /> {sched.bus.name}
                        </h4>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {sched.bus.busNumber} | <strong style={{ color: 'var(--accent)' }}>{sched.bus.type}</strong>
                        </span>
                      </div>
                      
                      <div className="schedule-route-info">
                        <div style={{ textAlign: 'right' }}>
                          <div className="schedule-time">{sched.departureTime}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{sched.sourceStop}</div>
                        </div>
                        <div className="route-arrow">➔</div>
                        <div>
                          <div className="schedule-time">{sched.arrivalTime}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{sched.destinationStop}</div>
                        </div>
                      </div>

                      <div>
                        <div className="schedule-fare">₹{sched.fare}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{sched.distance} km total</div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                        <span className="badge badge-success">{sched.availableSeatsCount} seats available</span>
                        <button 
                          className="btn btn-outline" 
                          style={{ padding: '0.4rem 1rem', fontSize: '0.85rem' }} 
                          onClick={() => handleViewSeats(sched)}
                        >
                          Select Seats
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Seat Layout View */}
            {selectedSchedule && (
              <div className="card" style={{ marginTop: '2.5rem' }}>
                <h3 className="card-title">
                  <Layers size={20} color="var(--primary)" /> Seat Selection Grid for {selectedSchedule.bus.name}
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                  Booking journey segment: <strong>{selectedSchedule.sourceStop} ({selectedSchedule.sourceSequence})</strong> to <strong>{selectedSchedule.destinationStop} ({selectedSchedule.destinationSequence})</strong>. 
                  Seats showing occupied are booked on overlapping segments of the route.
                </p>

                {loadingSeats ? (
                  <div style={{ textAlign: 'center', padding: '2rem' }}>
                    <RefreshCw size={24} className="spin" style={{ color: 'var(--primary)' }} />
                    <p style={{ marginTop: '0.5rem' }}>Loading dynamic seating arrangement...</p>
                  </div>
                ) : (
                  <div className="seat-selection-container">
                    <div className="bus-layout">
                      <div className="bus-front">
                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-dark)' }}>FRONT / ENGINE</span>
                        <div className="steering-wheel">Driver</div>
                      </div>
                      
                      <div className="seats-grid">
                        {seats.map(seat => (
                          <div 
                            key={seat.seatNumber} 
                            className={`seat ${seat.available ? (selectedSeat === seat.seatNumber ? 'selected' : 'available') : 'occupied'}`}
                            onClick={() => seat.available && setSelectedSeat(seat.seatNumber === selectedSeat ? null : seat.seatNumber)}
                          >
                            {seat.seatNumber}
                            {!seat.available && (
                              <span className="seat-tooltip">
                                Occupied: {seat.bookedFrom} ➔ {seat.bookedTo}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="legend">
                        <div className="legend-item">
                          <div className="legend-color" style={{ background: 'rgba(16, 185, 129, 0.15)', border: '2px solid var(--secondary)' }}></div>
                          <span>Available</span>
                        </div>
                        <div className="legend-item">
                          <div className="legend-color" style={{ background: 'var(--primary)' }}></div>
                          <span>Selected</span>
                        </div>
                        <div className="legend-item">
                          <div className="legend-color" style={{ background: 'rgba(239, 68, 68, 0.15)', border: '2px solid rgba(239, 68, 68, 0.4)' }}></div>
                          <span>Occupied (Segment)</span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <div className="ticket-details-card">
                        <h4 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>Fare Breakup</h4>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <span style={{ color: 'var(--text-muted)' }}>Segment Distance:</span>
                          <span>{selectedSchedule.distance} km</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <span style={{ color: 'var(--text-muted)' }}>Base Fare per km:</span>
                          <span>₹{selectedSchedule.route.stops[0].distanceFromStart === 0 ? selectedSchedule.farePerKm.toFixed(2) : '2.00'}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <span style={{ color: 'var(--text-muted)' }}>Selected Seat:</span>
                          <span>{selectedSeat ? `Seat ${selectedSeat}` : 'None Selected'}</span>
                        </div>
                        
                        <div style={{ display: 'flex', justifyContent: 'space-between', margin: '1rem 0 1.5rem 0', paddingTop: '0.75rem', borderTop: '1px dashed var(--border-color)', fontSize: '1.2rem', fontWeight: 800 }}>
                          <span>Total Amount:</span>
                          <span style={{ color: 'var(--secondary)' }}>₹{selectedSchedule.fare}</span>
                        </div>

                        <button 
                          onClick={handleInitiateBooking} 
                          className="btn btn-primary" 
                          style={{ width: '100%' }}
                          disabled={!selectedSeat}
                        >
                          Proceed to Book
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* VIEW: Ticket Receipt View */}
        {currentTab === 'ticket' && bookedTicket && (
          <div className="card" style={{ maxWidth: '600px', margin: '0 auto' }}>
            <h2 className="card-title" style={{ justifyContent: 'center', marginBottom: '1.5rem' }}>
              <CheckCircle size={24} color="var(--secondary)" /> Booking Confirmed!
            </h2>

            <div className="ticket-receipt">
              <div className="ticket-header">
                <h3 style={{ color: '#fff', fontSize: '1.25rem' }}>Antigravity Bus Ticket</h3>
                <span style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.7)' }}>Scan for Boarding & Emergency Info</span>
              </div>
              <div className="ticket-body">
                <div className="ticket-qr">
                  {bookedTicket.qrCodeUrl && (
                    <img src={bookedTicket.qrCodeUrl} alt="Ticket QR Code" />
                  )}
                </div>
                
                <h4 style={{ fontSize: '1.1rem', margin: '0.5rem 0' }}>Ticket ID: {bookedTicket.ticketId}</h4>

                <div className="ticket-info-grid">
                  <div className="ticket-info-item">
                    <span className="ticket-info-label">Passenger</span>
                    <span className="ticket-info-value">{bookedTicket.passenger?.name}</span>
                  </div>
                  <div className="ticket-info-item">
                    <span className="ticket-info-label">Bus Number</span>
                    <span className="ticket-info-value">{bookedTicket.bus?.busNumber}</span>
                  </div>
                  <div className="ticket-info-item">
                    <span className="ticket-info-label">Source Stop</span>
                    <span className="ticket-info-value">{bookedTicket.sourceStop}</span>
                  </div>
                  <div className="ticket-info-item">
                    <span className="ticket-info-label">Destination Stop</span>
                    <span className="ticket-info-value">{bookedTicket.destinationStop}</span>
                  </div>
                  <div className="ticket-info-item">
                    <span className="ticket-info-label">Seat Number</span>
                    <span className="ticket-info-value" style={{ color: 'var(--primary)', fontWeight: 800 }}>Seat {bookedTicket.seatNumber}</span>
                  </div>
                  <div className="ticket-info-item">
                    <span className="ticket-info-label">Travel Date</span>
                    <span className="ticket-info-value">{bookedTicket.travelDate}</span>
                  </div>
                  <div className="ticket-info-item">
                    <span className="ticket-info-label">Fare Paid</span>
                    <span className="ticket-info-value" style={{ color: 'var(--secondary)' }}>₹{bookedTicket.fare}</span>
                  </div>
                  <div className="ticket-info-item">
                    <span className="ticket-info-label">Status</span>
                    <span className="ticket-info-value">
                      <span className="badge badge-success">{bookedTicket.status}</span>
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '1rem', width: '100%' }}>
                  <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => window.print()}>
                    <Download size={16} /> Print Ticket
                  </button>
                  <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setCurrentTab('bookings')}>
                    View All Bookings
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: My Bookings */}
        {currentTab === 'bookings' && (
          <div className="card">
            <h2 className="card-title">
              <BookOpen size={22} color="var(--primary)" /> Passenger Bookings List
            </h2>
            
            {myBookings.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                You have not booked any tickets yet.
                <br />
                <button className="btn btn-primary" style={{ marginTop: '1.25rem' }} onClick={() => setCurrentTab('search')}>
                  Book Now
                </button>
              </div>
            ) : (
              <div className="table-container">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Ticket ID</th>
                      <th>Bus Number</th>
                      <th>Route Segment</th>
                      <th>Seat</th>
                      <th>Date</th>
                      <th>Fare</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myBookings.map(b => (
                      <tr key={b._id}>
                        <td><strong>{b.ticketId}</strong></td>
                        <td>{b.bus?.busNumber}</td>
                        <td>{b.sourceStop} ➔ {b.destinationStop}</td>
                        <td style={{ fontWeight: 'bold' }}>Seat {b.seatNumber}</td>
                        <td>{b.travelDate}</td>
                        <td>₹{b.fare}</td>
                        <td>
                          <span className={`badge ${b.status === 'Booked' ? 'badge-primary' : b.status === 'Boarded' ? 'badge-success' : b.status === 'Cancelled' ? 'badge-danger' : 'badge-accent'}`}>
                            {b.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button 
                              className="btn btn-outline" 
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                              onClick={() => { setBookedTicket(b); setCurrentTab('ticket'); }}
                            >
                              Show QR
                            </button>
                            {b.status === 'Booked' && (
                              <button 
                                className="btn btn-danger" 
                                style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                                onClick={() => handleCancelBooking(b._id)}
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* VIEW: Conductor Scanner Module */}
        {currentTab === 'conductor' && (
          <div className="card">
            <h2 className="card-title">
              <QrCode size={22} color="var(--primary)" /> Conductor Scanning Board
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '2rem' }}>
              Scan passengers' tickets to verify validity and view mandatory emergency healthcare details.
            </p>

            <div className="scanner-container">
              <div>
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ marginBottom: '0.5rem' }}>1. Scan QR Code via Camera</h4>
                  {scannerActive ? (
                    <div>
                      <div id="reader" style={{ maxWidth: '400px' }}></div>
                      <button className="btn btn-danger" style={{ marginTop: '1rem' }} onClick={stopCameraScanner}>
                        Stop Camera
                      </button>
                    </div>
                  ) : (
                    <button className="btn btn-primary" onClick={startCameraScanner}>
                      Start Camera Scanner
                    </button>
                  )}
                </div>

                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
                  <h4>2. Or Look Up Manually</h4>
                  <div className="form-group" style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="e.g. QR-TKT-XXXXXX"
                      value={manualTicketId}
                      onChange={(e) => setManualTicketId(e.target.value)}
                    />
                    <button 
                      className="btn btn-outline" 
                      onClick={() => handleVerifyTicket(manualTicketId)}
                      disabled={!manualTicketId}
                    >
                      Verify
                    </button>
                  </div>
                </div>

                {scannerError && (
                  <div className="card" style={{ borderColor: 'var(--danger)', marginTop: '1rem', background: 'var(--danger-glow)' }}>
                    <p style={{ color: 'var(--danger)' }}>{scannerError}</p>
                  </div>
                )}
              </div>

              {/* Scanned ticket info */}
              <div>
                {scannedTicket ? (
                  <div className="ticket-details-card" style={{ borderColor: scannedTicket.status === 'Cancelled' ? 'var(--danger)' : 'var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                      <h4 style={{ fontSize: '1.1rem' }}>Verification Details</h4>
                      <span className={`badge ${scannedTicket.status === 'Booked' ? 'badge-primary' : scannedTicket.status === 'Boarded' ? 'badge-success' : scannedTicket.status === 'Cancelled' ? 'badge-danger' : 'badge-accent'}`}>
                        {scannedTicket.status}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                      <div><strong>Ticket ID:</strong> {scannedTicket.ticketId}</div>
                      <div><strong>Passenger:</strong> {scannedTicket.passengerName} ({scannedTicket.passengerEmail})</div>
                      <div><strong>Bus details:</strong> {scannedTicket.busNumber} ({scannedTicket.busName})</div>
                      <div><strong>Journey route:</strong> {scannedTicket.sourceStop} ➔ {scannedTicket.destinationStop}</div>
                      <div><strong>Assigned seat:</strong> <span style={{ color: 'var(--primary)', fontWeight: 800 }}>Seat {scannedTicket.seatNumber}</span></div>
                      <div><strong>Travel date:</strong> {scannedTicket.travelDate}</div>
                    </div>

                    {/* Sensitive Healthcare Data */}
                    <div style={{ border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '8px', padding: '1rem', background: 'rgba(245, 158, 11, 0.05)', marginBottom: '1.5rem' }}>
                      <h5 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent)', marginBottom: '0.75rem' }}>
                        <Activity size={16} /> Confidential Medical profile
                      </h5>
                      
                      {scannedTicket.authorizedForHealthcare ? (
                        scannedTicket.healthcareInfo ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.85rem' }}>
                            <div><strong>Blood Group:</strong> <span style={{ color: 'var(--danger)', fontWeight: 800 }}>{scannedTicket.healthcareInfo.bloodGroup || 'Not provided'}</span></div>
                            <div><strong>Emergency Contact Name:</strong> {scannedTicket.healthcareInfo.emergencyContactName || 'Not provided'}</div>
                            <div><strong>Emergency Contact Phone:</strong> {scannedTicket.healthcareInfo.emergencyContactPhone || 'Not provided'}</div>
                            <div><strong>Allergies:</strong> {scannedTicket.healthcareInfo.allergies || 'None'}</div>
                            <div><strong>Medical conditions:</strong> {scannedTicket.healthcareInfo.medicalConditions || 'None'}</div>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Passenger did not fill healthcare profile.</span>
                        )
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          <Lock size={16} style={{ color: 'var(--danger)', flexShrink: 0 }} />
                          <span>Sensitive medical details are hidden. Log in as a authorized Conductor/Emergency Responder to decrypt records.</span>
                        </div>
                      )}
                    </div>

                    {scannedTicket.status === 'Booked' && scannedTicket.authorizedForHealthcare && (
                      <button 
                        className="btn btn-secondary" 
                        style={{ width: '100%' }}
                        onClick={() => handleBoardPassenger(scannedTicket.ticketId)}
                      >
                        Check-in & Board Passenger
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="ticket-details-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px', color: 'var(--text-dark)' }}>
                    <ShieldAlert size={48} />
                    <p style={{ marginTop: '1rem', fontSize: '0.9rem' }}>Scan a ticket QR code or type ID to display passenger ledger card.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW: Admin Control Panel */}
        {currentTab === 'admin' && user?.role === 'admin' && (
          <div className="card">
            <h2 className="card-title">
              <Layers size={22} color="var(--primary)" /> Admin Console Control Panel
            </h2>

            <div className="tabs-header">
              <button className={`tab-btn ${adminTab === 'analytics' ? 'active' : ''}`} onClick={() => setAdminTab('analytics')}>
                Dashboard Analytics
              </button>
              <button className={`tab-btn ${adminTab === 'buses' ? 'active' : ''}`} onClick={() => setAdminTab('buses')}>
                Manage Buses
              </button>
              <button className={`tab-btn ${adminTab === 'routes' ? 'active' : ''}`} onClick={() => setAdminTab('routes')}>
                Manage Routes
              </button>
              <button className={`tab-btn ${adminTab === 'schedules' ? 'active' : ''}`} onClick={() => setAdminTab('schedules')}>
                Manage Schedules
              </button>
              <button className={`tab-btn ${adminTab === 'bookings' ? 'active' : ''}`} onClick={() => setAdminTab('bookings')}>
                Bookings Ledger
              </button>
            </div>

            {/* Admin sub-view: Analytics */}
            {adminTab === 'analytics' && adminAnalytics && (
              <div>
                <div className="dashboard-grid">
                  <div className="card stat-card">
                    <div className="stat-icon"><DollarSign size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">₹{adminAnalytics.summary.totalRevenue}</span>
                      <span className="stat-label">Total Revenue</span>
                    </div>
                  </div>
                  <div className="card stat-card">
                    <div className="stat-icon"><BookOpen size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{adminAnalytics.summary.totalBookings}</span>
                      <span className="stat-label">Total Bookings</span>
                    </div>
                  </div>
                  <div className="card stat-card">
                    <div className="stat-icon"><BusIcon size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{adminAnalytics.summary.busCount}</span>
                      <span className="stat-label">Active Buses</span>
                    </div>
                  </div>
                  <div className="card stat-card">
                    <div className="stat-icon"><Users size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{adminAnalytics.summary.passengerCount}</span>
                      <span className="stat-label">Passengers</span>
                    </div>
                  </div>
                </div>

                <div className="card" style={{ background: 'rgba(15,23,42,0.3)' }}>
                  <h4 style={{ marginBottom: '1rem' }}>Route Wise Occupancy & Revenue Analytics</h4>
                  <div className="chart-bar-container">
                    {adminAnalytics.routeStats.length === 0 ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No booking statistics recorded yet.</p>
                    ) : (
                      adminAnalytics.routeStats.map(route => {
                        // Compute ratio for drawing chart bar
                        const maxVal = Math.max(...adminAnalytics.routeStats.map(r => r.revenue), 1000);
                        const percent = (route.revenue / maxVal) * 100;
                        return (
                          <div key={route.name} className="chart-bar-row">
                            <div className="chart-bar-name" title={route.name}>{route.name}</div>
                            <div className="chart-bar-outer">
                              <div className="chart-bar-inner" style={{ width: `${percent}%` }}></div>
                            </div>
                            <div className="chart-bar-val">₹{route.revenue} <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>({route.bookings} tkt)</span></div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Admin sub-view: Buses CRUD */}
            {adminTab === 'buses' && (
              <div>
                <form onSubmit={handleAddBus} className="card" style={{ background: 'rgba(15,23,42,0.3)', marginBottom: '2rem' }}>
                  <h4 style={{ marginBottom: '1rem' }}>Add New Bus</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: '1rem', alignItems: 'flex-end' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">BUS NUMBER</label>
                      <input type="text" className="form-control" placeholder="KA-01-MJ-1234" value={busNum} onChange={e => setBusNum(e.target.value)} required />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">BUS NAME</label>
                      <input type="text" className="form-control" placeholder="Club Class AC" value={busName} onChange={e => setBusName(e.target.value)} required />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">SEATING CAPACITY</label>
                      <input type="number" className="form-control" value={busCapacity} onChange={e => setBusCapacity(Number(e.target.value))} required />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">BUS TYPE</label>
                      <select className="form-control" value={busType} onChange={e => setBusType(e.target.value)}>
                        <option value="AC Sleeper">AC Sleeper</option>
                        <option value="AC Seater">AC Seater</option>
                        <option value="Non-AC Sleeper">Non-AC Sleeper</option>
                        <option value="Non-AC Seater">Non-AC Seater</option>
                      </select>
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ height: '42px' }}>
                      <Plus size={16} /> Add Bus
                    </button>
                  </div>
                </form>

                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Bus Number</th>
                        <th>Name</th>
                        <th>Capacity</th>
                        <th>Type</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminBuses.map(b => (
                        <tr key={b._id}>
                          <td><strong>{b.busNumber}</strong></td>
                          <td>{b.name}</td>
                          <td>{b.totalSeats} seats</td>
                          <td><span className="badge badge-primary">{b.type}</span></td>
                          <td>
                            <button className="btn btn-danger" style={{ padding: '0.25rem 0.5rem' }} onClick={() => handleDeleteBus(b._id)}>
                              <Trash size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Admin sub-view: Routes CRUD */}
            {adminTab === 'routes' && (
              <div>
                <form onSubmit={handleAddRoute} className="card" style={{ background: 'rgba(15,23,42,0.3)', marginBottom: '2rem' }}>
                  <h4 style={{ marginBottom: '1rem' }}>Add New Sequential Route</h4>
                  <div className="form-group">
                    <label className="form-label">ROUTE NAME</label>
                    <input type="text" className="form-control" placeholder="e.g. Bengaluru - Trichy Express" value={routeName} onChange={e => setRouteName(e.target.value)} required />
                  </div>
                  
                  <h5 style={{ margin: '1rem 0 0.5rem 0', color: 'var(--text-muted)' }}>Route Stop Sequence</h5>
                  
                  {routeStops.map((stop, index) => (
                    <div key={index} style={{ display: 'grid', gridTemplateColumns: '1fr 0.6fr 0.6fr 0.4fr auto', gap: '1rem', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <input 
                          type="text" 
                          className="form-control" 
                          placeholder={`Stop Name (e.g. ${index === 0 ? 'Bengaluru' : 'Trichy'})`} 
                          value={stop.stopName}
                          onChange={e => handleUpdateStopInForm(index, 'stopName', e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <input 
                          type="number" 
                          className="form-control" 
                          placeholder="Distance (km) from start"
                          value={stop.distanceFromStart || ''}
                          onChange={e => handleUpdateStopInForm(index, 'distanceFromStart', e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <input 
                          type="number" 
                          className="form-control" 
                          placeholder="Time (mins) from start"
                          value={stop.durationFromStart || ''}
                          onChange={e => handleUpdateStopInForm(index, 'durationFromStart', e.target.value)}
                          required
                        />
                      </div>
                      <div style={{ textAlign: 'center', fontWeight: 'bold' }}>
                        Seq #{index}
                      </div>
                      <button type="button" className="btn btn-outline" style={{ padding: '0.5rem', color: 'var(--danger)' }} onClick={() => handleRemoveStopFromForm(index)}>
                        <Trash size={14} />
                      </button>
                    </div>
                  ))}

                  <div style={{ display: 'flex', gap: '1rem', marginTop: '1.25rem' }}>
                    <button type="button" className="btn btn-outline" onClick={handleAddStopToForm}>
                      <Plus size={14} /> Add Stop Node
                    </button>
                    <button type="submit" className="btn btn-primary">
                      Create Complete Route
                    </button>
                  </div>
                </form>

                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Route Name</th>
                        <th>Stops Chain Sequence</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminRoutes.map(r => (
                        <tr key={r._id}>
                          <td><strong>{r.name}</strong></td>
                          <td>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                              {r.stops.map((s, i) => (
                                <React.Fragment key={s.stopName}>
                                  <span className="badge badge-success" style={{ textTransform: 'none' }}>
                                    {s.stopName} <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>({s.distanceFromStart}km)</span>
                                  </span>
                                  {i < r.stops.length - 1 && <span style={{ color: 'var(--text-dark)' }}>➔</span>}
                                </React.Fragment>
                              ))}
                            </div>
                          </td>
                          <td>
                            <button className="btn btn-danger" style={{ padding: '0.25rem 0.5rem' }} onClick={() => handleDeleteRoute(r._id)}>
                              <Trash size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Admin sub-view: Schedules CRUD */}
            {adminTab === 'schedules' && (
              <div>
                <form onSubmit={handleAddSchedule} className="card" style={{ background: 'rgba(15,23,42,0.3)', marginBottom: '2rem' }}>
                  <h4 style={{ marginBottom: '1rem' }}>Add New Operational Schedule</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.5fr 0.5fr 0.5fr auto', gap: '1rem', alignItems: 'flex-end' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">ASSIGNED BUS</label>
                      <select className="form-control" value={schedBusId} onChange={e => setSchedBusId(e.target.value)} required>
                        <option value="">-- Choose Bus --</option>
                        {adminBuses.map(b => (
                          <option key={b._id} value={b._id}>{b.name} ({b.busNumber})</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">ASSIGNED ROUTE</label>
                      <select className="form-control" value={schedRouteId} onChange={e => setSchedRouteId(e.target.value)} required>
                        <option value="">-- Choose Route --</option>
                        {adminRoutes.map(r => (
                          <option key={r._id} value={r._id}>{r.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">DEP. TIME</label>
                      <input type="text" className="form-control" value={schedDep} onChange={e => setSchedDep(e.target.value)} placeholder="08:00" required />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">ARR. TIME</label>
                      <input type="text" className="form-control" value={schedArr} onChange={e => setSchedArr(e.target.value)} placeholder="16:00" required />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">FARE/KM (₹)</label>
                      <input type="number" step="0.1" className="form-control" value={schedFare} onChange={e => setSchedFare(e.target.value)} required />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ height: '42px' }}>
                      <Plus size={16} /> Schedule
                    </button>
                  </div>
                </form>

                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Assigned Bus</th>
                        <th>Route Name</th>
                        <th>Departs</th>
                        <th>Arrives</th>
                        <th>Fare Rate</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminSchedules.map(s => (
                        <tr key={s._id}>
                          <td><strong>{s.bus?.name || 'Bus Removed'}</strong> ({s.bus?.busNumber})</td>
                          <td>{s.route?.name || 'Route Removed'}</td>
                          <td>{s.departureTime}</td>
                          <td>{s.arrivalTime}</td>
                          <td>₹{s.farePerKm?.toFixed(2)}/km</td>
                          <td>
                            <button className="btn btn-danger" style={{ padding: '0.25rem 0.5rem' }} onClick={() => handleDeleteSchedule(s._id)}>
                              <Trash size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Admin sub-view: Bookings Ledger */}
            {adminTab === 'bookings' && adminAnalytics && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <h4 style={{ margin: 0 }}>Entire bookings repository log</h4>
                  <button className="btn btn-secondary" onClick={exportToCSV}>
                    <FileSpreadsheet size={16} /> Export to CSV Report
                  </button>
                </div>

                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Ticket ID</th>
                        <th>Passenger</th>
                        <th>Bus Number</th>
                        <th>Segment</th>
                        <th>Seat</th>
                        <th>Date</th>
                        <th>Fare</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminAnalytics.allBookings.map(b => (
                        <tr key={b._id}>
                          <td><strong>{b.ticketId}</strong></td>
                          <td>{b.passenger?.name || 'Deleted User'}<br/><span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{b.passenger?.email}</span></td>
                          <td>{b.bus?.busNumber}</td>
                          <td>{b.sourceStop} ➔ {b.destinationStop}</td>
                          <td style={{ fontWeight: 'bold' }}>Seat {b.seatNumber}</td>
                          <td>{b.travelDate}</td>
                          <td>₹{b.fare}</td>
                          <td>
                            <span className={`badge ${b.status === 'Booked' ? 'badge-primary' : b.status === 'Boarded' ? 'badge-success' : b.status === 'Cancelled' ? 'badge-danger' : 'badge-accent'}`}>
                              {b.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* VIEW: Profile & Healthcare Update */}
        {currentTab === 'profile' && user && (
          <div className="card" style={{ maxWidth: '700px', margin: '0 auto' }}>
            <h2 className="card-title">
              <UserIcon size={22} color="var(--primary)" /> Profile & Emergency Healthcare configuration
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '2rem' }}>
              Keep your contact details and vital medical metrics up to date. This medical profile remains encrypted and is visible only to emergency responders or ticket conductors scanning your QR code.
            </p>

            <form onSubmit={handleUpdateProfile}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <div>
                  <h4 style={{ marginBottom: '1rem', color: 'var(--primary)' }}>General Info</h4>
                  <div className="form-group">
                    <label className="form-label">FULL NAME</label>
                    <input type="text" className="form-control" value={profName} onChange={e => setProfName(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">EMAIL ADDRESS</label>
                    <input type="email" className="form-control" value={profEmail} onChange={e => setProfEmail(e.target.value)} required />
                  </div>
                </div>

                <div>
                  <h4 style={{ marginBottom: '1rem', color: 'var(--accent)' }}>Healthcare Profile</h4>
                  <div className="form-group">
                    <label className="form-label">BLOOD GROUP</label>
                    <select className="form-control" value={profBlood} onChange={e => setProfBlood(e.target.value)}>
                      <option value="">Select Blood Group</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">EMERGENCY CONTACT NAME</label>
                    <input type="text" className="form-control" placeholder="e.g. Spouse / Parent" value={profContactName} onChange={e => setProfContactName(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">EMERGENCY CONTACT PHONE</label>
                    <input type="text" className="form-control" placeholder="e.g. +91 9999999999" value={profContactPhone} onChange={e => setProfContactPhone(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">ALLERGIES (Optional)</label>
                    <input type="text" className="form-control" placeholder="e.g. Penicillin, Peanuts" value={profAllergies} onChange={e => setProfAllergies(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">CHRONIC CONDITIONS / NOTES</label>
                    <input type="text" className="form-control" placeholder="e.g. Diabetes, Asthma" value={profConditions} onChange={e => setProfConditions(e.target.value)} />
                  </div>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                Save Profile Changes
              </button>
            </form>
          </div>
        )}

        {/* VIEW: Login & Signup */}
        {currentTab === 'auth' && (
          <div className="auth-container">
            <div className="card auth-card">
              {authMode === 'login' ? (
                <div>
                  <h2 className="card-title" style={{ justifyContent: 'center' }}>
                    <LogIn size={22} color="var(--primary)" /> Passenger & Staff Sign In
                  </h2>
                  <form onSubmit={handleLogin} style={{ marginTop: '1.5rem' }}>
                    <div className="form-group">
                      <label className="form-label">EMAIL ADDRESS</label>
                      <input type="email" className="form-control" placeholder="e.g. passenger@test.com" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} required />
                    </div>
                    <div className="form-group">
                      <label className="form-label">PASSWORD</label>
                      <input type="password" className="form-control" placeholder="••••••••" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} required />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }}>
                      Sign In
                    </button>
                    
                    <p style={{ marginTop: '1.25rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      Don't have an account?{' '}
                      <span style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }} onClick={() => setAuthMode('register')}>
                        Register Now
                      </span>
                    </p>
                  </form>
                </div>
              ) : (
                <div>
                  <h2 className="card-title" style={{ justifyContent: 'center' }}>
                    <UserPlus size={22} color="var(--primary)" /> Create Passenger Account
                  </h2>
                  <form onSubmit={handleRegister} style={{ marginTop: '1.5rem' }}>
                    <div className="form-group">
                      <label className="form-label">FULL NAME</label>
                      <input type="text" className="form-control" placeholder="Rahul Kumar" value={regName} onChange={e => setRegName(e.target.value)} required />
                    </div>
                    <div className="form-group">
                      <label className="form-label">EMAIL ADDRESS</label>
                      <input type="email" className="form-control" placeholder="rahul@test.com" value={regEmail} onChange={e => setRegEmail(e.target.value)} required />
                    </div>
                    <div className="form-group">
                      <label className="form-label">PASSWORD</label>
                      <input type="password" className="form-control" placeholder="Min 6 characters" value={regPassword} onChange={e => setRegPassword(e.target.value)} required />
                    </div>
                    <div className="form-group">
                      <label className="form-label">ACCOUNT ROLE TYPE</label>
                      <select className="form-control" value={regRole} onChange={e => setRegRole(e.target.value)}>
                        <option value="passenger">Passenger</option>
                        <option value="conductor">Conductor (Staff)</option>
                        <option value="admin">System Admin</option>
                      </select>
                    </div>

                    <h4 style={{ margin: '1.5rem 0 0.75rem 0', color: 'var(--accent)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem', fontSize: '0.95rem' }}>
                      Optional Emergency Medical details
                    </h4>
                    
                    <div className="form-group">
                      <label className="form-label">BLOOD GROUP</label>
                      <select className="form-control" value={regBlood} onChange={e => setRegBlood(e.target.value)}>
                        <option value="">Select Blood Group</option>
                        <option value="A+">A+</option>
                        <option value="A-">A-</option>
                        <option value="B+">B+</option>
                        <option value="B-">B-</option>
                        <option value="AB+">AB+</option>
                        <option value="AB-">AB-</option>
                        <option value="O+">O+</option>
                        <option value="O-">O-</option>
                      </select>
                    </div>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div className="form-group">
                        <label className="form-label">EMERGENCY CONTACT NAME</label>
                        <input type="text" className="form-control" placeholder="Father / Mother" value={regContactName} onChange={e => setRegContactName(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">EMERGENCY CONTACT PHONE</label>
                        <input type="text" className="form-control" placeholder="+91 99999..." value={regContactPhone} onChange={e => setRegContactPhone(e.target.value)} />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">KNOWN ALLERGIES</label>
                      <input type="text" className="form-control" placeholder="e.g. Peanuts, Penicillin" value={regAllergies} onChange={e => setRegAllergies(e.target.value)} />
                    </div>

                    <div className="form-group">
                      <label className="form-label">CHRONIC CONDITIONS / IMPORTANT MEDICAL NOTES</label>
                      <input type="text" className="form-control" placeholder="e.g. Asthma, Diabetes" value={regConditions} onChange={e => setRegConditions(e.target.value)} />
                    </div>

                    <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }}>
                      Register Account
                    </button>
                    
                    <p style={{ marginTop: '1.25rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      Already have an account?{' '}
                      <span style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }} onClick={() => setAuthMode('login')}>
                        Sign In
                      </span>
                    </p>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* MODAL: Simulated Checkout Gateway (Razorpay Replica) */}
      {showCheckout && selectedSchedule && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px', padding: 0, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.15)' }}>
            
            <div style={{ background: '#1c2438', padding: '1.5rem', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifySelf: 'center', justifyContent: 'center', fontWeight: 'bold' }}>R</div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '1rem', color: '#fff' }}>Razorpay Secure</h4>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Smart QR Bus Ticket Booking</span>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Amount to Pay</span>
                <h4 style={{ margin: 0, color: 'var(--secondary)', fontSize: '1.2rem', fontWeight: 800 }}>₹{selectedSchedule.fare}</h4>
              </div>
            </div>

            <div style={{ padding: '1.5rem' }}>
              <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.75rem', background: 'rgba(255,255,255,0.02)', marginBottom: '1.25rem', fontSize: '0.85rem' }}>
                <div><strong>Bus:</strong> {selectedSchedule.bus.name} ({selectedSchedule.bus.busNumber})</div>
                <div><strong>Route:</strong> {selectedSchedule.sourceStop} to {selectedSchedule.destinationStop}</div>
                <div><strong>Journey Segment:</strong> Seat {selectedSeat} | Date {travelDate}</div>
              </div>

              <h5 style={{ marginBottom: '0.75rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>Select Simulated Payment Method</h5>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <button 
                  className={`btn ${simulatedPaymentMode === 'card' ? 'btn-primary' : 'btn-outline'}`} 
                  style={{ padding: '0.5rem' }} 
                  onClick={() => setSimulatedPaymentMode('card')}
                >
                  <CreditCard size={16} /> Credit/Debit Card
                </button>
                <button 
                  className={`btn ${simulatedPaymentMode === 'upi' ? 'btn-primary' : 'btn-outline'}`} 
                  style={{ padding: '0.5rem' }} 
                  onClick={() => setSimulatedPaymentMode('upi')}
                >
                  <RefreshCw size={16} /> UPI / QR code
                </button>
              </div>

              {simulatedPaymentMode === 'card' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <input type="text" className="form-control" placeholder="Card Number (4000 1234 5678 9010)" defaultValue="4000 1234 5678 9010" disabled />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <input type="text" className="form-control" placeholder="Expiry Date (MM/YY)" defaultValue="12/29" disabled />
                    <input type="password" className="form-control" placeholder="CVV" defaultValue="123" disabled />
                  </div>
                  <input type="text" className="form-control" placeholder="Cardholder Name" value={user?.name} disabled />
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '1rem', border: '1px dashed var(--border-color)', borderRadius: '8px' }}>
                  <QrCode size={120} style={{ margin: '0 auto', color: 'white' }} />
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>Scan mock dynamic UPI QR to verify payment simulator</p>
                </div>
              )}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.75rem' }}>
                <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowCheckout(false)}>
                  Cancel Pay
                </button>
                <button className="btn btn-secondary" style={{ flex: 1.5 }} onClick={handleSimulatePayment}>
                  Simulate Success Pay
                </button>
              </div>
              
              <div style={{ textAlign: 'center', fontSize: '0.7rem', color: 'var(--text-dark)', marginTop: '1rem' }}>
                This is a simulated Razorpay payment gateway for demo & testing verification.
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
