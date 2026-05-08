import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { User, LogOut, Shield, MapPin, Building2 } from 'lucide-react';

export default function ProfilePage() {
  const [student, setStudent] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/student/me').then(setStudent);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('student_token');
    navigate('/login');
  };

  if (!student) return <div className="container"><p>Loading profile...</p></div>;

  return (
    <div className="container animate-fade-in">
      <h1 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '24px' }}>My Profile</h1>

      <div className="glass-card" style={{ padding: '30px', textAlign: 'center', marginBottom: '24px' }}>
        <div style={{ width: '80px', height: '80px', background: '#e0e7ff', borderRadius: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: '#6366f1' }}>
          <User size={40} />
        </div>
        <h2 style={{ fontSize: '22px', fontWeight: '700' }}>{student.name}</h2>
        <p style={{ color: '#64748b' }}>{student.rollNumber}</p>
        <span className={`badge ${student.isFrozen ? 'badge-danger' : 'badge-success'}`} style={{ marginTop: '12px', display: 'inline-block' }}>
          {student.isFrozen ? 'Account Frozen' : 'Active Member'}
        </span>
      </div>

      <div className="glass-card" style={{ overflow: 'hidden', marginBottom: '24px' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <MapPin size={20} color="#64748b" />
          <div>
            <p style={{ fontSize: '12px', color: '#64748b' }}>Hostel</p>
            <p style={{ fontWeight: '500' }}>Hostel {student.hostel}</p>
          </div>
        </div>
        <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Building2 size={20} color="#64748b" />
          <div>
            <p style={{ fontSize: '12px', color: '#64748b' }}>Assigned Mess</p>
            <p style={{ fontWeight: '500' }}>{student.mess?.name}</p>
          </div>
        </div>
      </div>

      <button className="btn btn-secondary" style={{ width: '100%', color: '#ef4444', borderColor: '#fee2e2' }} onClick={handleLogout}>
        <LogOut size={20} />
        Logout
      </button>
    </div>
  );
}
