import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { LogIn } from 'lucide-react';

export default function LoginPage() {
  const [rollNumber, setRollNumber] = useState('22F-100');
  const [password, setPassword] = useState('student123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await api.post('/auth/student/login', { rollNumber, password });
      localStorage.setItem('student_token', response.token);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ paddingTop: '80px' }}>
      <div className="glass-card animate-fade-in" style={{ padding: '40px 30px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{ background: '#6366f1', width: '64px', height: '64px', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: 'white' }}>
            <LogIn size={32} />
          </div>
          <h1 style={{ fontSize: '28px', fontWeight: '700' }}>Welcome Back</h1>
          <p style={{ color: '#64748b', marginTop: '8px' }}>Sign in to manage your mess meals</p>
        </div>

        <form onSubmit={handleLogin}>
          <div className="input-group">
            <label>Roll Number</label>
            <input 
              type="text" 
              value={rollNumber} 
              onChange={(e) => setRollNumber(e.target.value)} 
              placeholder="e.g. 22F-100"
              required 
            />
          </div>
          <div className="input-group">
            <label>Password</label>
            <input 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              placeholder="••••••••"
              required 
            />
          </div>
          {error && <p style={{ color: '#ef4444', fontSize: '14px', marginBottom: '16px', textAlign: 'center' }}>{error}</p>}
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
