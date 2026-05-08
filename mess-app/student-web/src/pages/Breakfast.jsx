import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { ChevronLeft, Plus, Minus, ShoppingBag } from 'lucide-react';

export default function BreakfastPage() {
  const [items, setItems] = useState([]);
  const [selections, setSelections] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/student/breakfast/menu').then(setItems);
  }, []);

  const updateQuantity = (id, delta) => {
    setSelections((prev) => {
      const current = prev[id] || 0;
      const next = Math.max(0, current + delta);
      const newSels = { ...prev };
      if (next === 0) delete newSels[id];
      else newSels[id] = next;
      return newSels;
    });
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const payload = Object.entries(selections).map(([id, quantity]) => ({ id, quantity }));
      await api.post('/student/breakfast/tick', { selections: payload });
      navigate('/');
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => navigate(-1)}>
          <ChevronLeft size={24} />
        </button>
        <h1 style={{ fontSize: '24px', fontWeight: '700' }}>Breakfast Menu</h1>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '32px' }}>
        {items.map((item) => (
          <div key={item.id} className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontWeight: '600' }}>{item.name}</h3>
              <p style={{ color: '#64748b', fontSize: '14px' }}>Rs. {item.price}</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', background: '#f1f5f9', padding: '6px', borderRadius: '12px' }}>
              <button 
                onClick={() => updateQuantity(item.id, -1)}
                style={{ border: 'none', background: 'white', width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Minus size={16} />
              </button>
              <span style={{ fontWeight: '700', minWidth: '20px', textAlign: 'center' }}>{selections[item.id] || 0}</span>
              <button 
                onClick={() => updateQuantity(item.id, 1)}
                style={{ border: 'none', background: 'white', width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <button 
        className="btn btn-primary" 
        style={{ width: '100%', padding: '16px' }}
        disabled={Object.keys(selections).length === 0 || submitting}
        onClick={handleConfirm}
      >
        <ShoppingBag size={20} />
        {submitting ? 'Processing...' : 'Confirm Selections'}
      </button>
    </div>
  );
}
