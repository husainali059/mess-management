import { useEffect, useState } from 'react';
import api from '../services/api';
import { Receipt, Calendar, CreditCard } from 'lucide-react';

export default function BillPage() {
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/student/bill/current').then((res) => {
      setBill(res);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="container"><p>Loading bills...</p></div>;

  return (
    <div className="container animate-fade-in">
      <h1 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '24px' }}>Monthly Bill</h1>

      <div className="glass-card" style={{ background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', color: 'white', padding: '30px', marginBottom: '24px', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: '-20px', top: '-20px', opacity: 0.1 }}>
          <CreditCard size={150} />
        </div>
        <p style={{ opacity: 0.8, fontSize: '14px', marginBottom: '8px' }}>Amount to Pay</p>
        <h2 style={{ fontSize: '36px', fontWeight: '700' }}>Rs. {bill.totalAmount}</h2>
        <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '14px', background: 'rgba(255,255,255,0.2)', padding: '4px 12px', borderRadius: '20px' }}>
            {bill.isPaid ? 'Paid' : 'Unpaid'}
          </span>
          <span style={{ fontSize: '14px', opacity: 0.8 }}>
            Due for: {new Date().toLocaleDateString([], { month: 'long', year: 'numeric' })}
          </span>
        </div>
      </div>

      <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Recent Activity</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {bill.billItems?.length > 0 ? (
          bill.billItems.slice(0).reverse().map((item) => (
            <div key={item.id} className="glass-card" style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <div style={{ background: '#f1f5f9', padding: '10px', borderRadius: '12px' }}>
                  <Receipt size={20} color="#6366f1" />
                </div>
                <div>
                  <p style={{ fontWeight: '500', fontSize: '15px' }}>{item.description}</p>
                  <p style={{ color: '#64748b', fontSize: '13px' }}>Meal Collected</p>
                </div>
              </div>
              <p style={{ fontWeight: '600' }}>Rs. {item.amount}</p>
            </div>
          ))
        ) : (
          <p style={{ textAlign: 'center', color: '#64748b', padding: '40px' }}>No transactions this month yet.</p>
        )}
      </div>
    </div>
  );
}
