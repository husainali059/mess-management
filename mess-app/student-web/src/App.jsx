import { BrowserRouter, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { Home, User, QrCode, FileText, LogOut, Coffee } from 'lucide-react';
import HomePage from './pages/Home';
import LoginPage from './pages/Login';
import BreakfastPage from './pages/Breakfast';
import QRPage from './pages/QR';
import BillPage from './pages/Bill';
import ProfilePage from './pages/Profile';

function BottomNav() {
  const location = useLocation();
  const isActive = (path) => location.pathname === path;

  if (location.pathname === '/login') return null;

  return (
    <nav className="bottom-nav">
      <Link to="/" className={`nav-item ${isActive('/') ? 'active' : ''}`}>
        <Home size={24} />
        <span>Home</span>
      </Link>
      <Link to="/qr" className={`nav-item ${isActive('/qr') ? 'active' : ''}`}>
        <QrCode size={24} />
        <span>QR Code</span>
      </Link>
      <Link to="/bill" className={`nav-item ${isActive('/bill') ? 'active' : ''}`}>
        <FileText size={24} />
        <span>Bill</span>
      </Link>
      <Link to="/profile" className={`nav-item ${isActive('/profile') ? 'active' : ''}`}>
        <User size={24} />
        <span>Profile</span>
      </Link>
    </nav>
  );
}

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('student_token');
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <main className="main-content">
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
            <Route path="/breakfast" element={<ProtectedRoute><BreakfastPage /></ProtectedRoute>} />
            <Route path="/qr" element={<ProtectedRoute><QRPage /></ProtectedRoute>} />
            <Route path="/bill" element={<ProtectedRoute><BillPage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          </Routes>
        </main>
        <BottomNav />
      </div>
    </BrowserRouter>
  );
}
