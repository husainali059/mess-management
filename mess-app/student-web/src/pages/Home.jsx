import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Coffee, ArrowRight, CheckCircle2, Clock, AlertCircle } from 'lucide-react';

export default function HomePage() {
  const [data, setData] = useState({ student: null, sessions: [] });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      const res = await api.get('/student/meals/today');
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openMeal = async (id) => {
    try {
      await api.post(`/student/meals/${id}/tick`);
      loadData();
    } catch (err) { alert(err.message); }
  };

  const cancelMeal = async (id) => {
    try {
      await api.delete(`/student/meals/${id}/tick`);
      loadData();
    } catch (err) { alert(err.message); }
  };

  if (loading) return <div className="container"><p>Loading dashboard...</p></div>;

  return (
    <div className="container animate-fade-in">
      <header style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: '700' }}>Today&apos;s Meals</h1>
        <p style={{ color: '#64748b' }}>Check menu and open your tokens</p>
      </header>

      {data.student?.isFrozen && (
        <div style={{ background: '#fee2e2', color: '#991b1b', padding: '16px', borderRadius: '12px', marginBottom: '20px', display: 'flex', gap: '12px' }}>
          <AlertCircle size={20} />
          <p style={{ fontSize: '14px', fontWeight: '500' }}>Account Frozen: Please clear your dues.</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {data.sessions.map((session) => (
          <div key={session.id} className="glass-card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '600', textTransform: 'capitalize' }}>{session.mealType}</h3>
                {session.menuItem && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px' }}>
                    <p style={{ color: '#6366f1', fontWeight: '500', fontSize: '14px' }}>
                      {session.menuItem.name}
                    </p>
                    <span style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b' }}>
                      Rs. {session.menuItem.price}
                    </span>
                  </div>
                )}
              </div>
              <span className={`badge ${
                session.status === 'collected' ? 'badge-success' : 
                session.status === 'opened' ? 'badge-warning' : 'badge-danger'
              }`}>
                {session.status.replace('_', ' ')}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', fontSize: '14px', marginBottom: '20px' }}>
              <Clock size={16} />
              <span>Deadline: {new Date(session.deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>

            {session.mealType === 'breakfast' ? (
              <button 
                className="btn btn-primary" 
                style={{ width: '100%' }}
                onClick={() => navigate('/breakfast')}
              >
                <Coffee size={18} />
                Select Breakfast Items
              </button>
            ) : (
              <div style={{ display: 'flex', gap: '10px' }}>
                {session.canOpen && session.status === 'not_opened' && (
                  <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => openMeal(session.id)}>
                    Open Token
                  </button>
                )}
                {session.canOpen && session.status === 'opened' && (
                  <button className="btn btn-secondary" style={{ flex: 1, color: '#ef4444' }} onClick={() => cancelMeal(session.id)}>
                    Cancel
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
