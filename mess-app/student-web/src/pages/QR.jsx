import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import api from '../services/api';
import { User, ShieldCheck } from 'lucide-react';

export default function QRPage() {
  const [qr, setQr] = useState('');
  const [student, setStudent] = useState(null);

  useEffect(() => {
    api.get('/student/qr').then((res) => setQr(res.qrPayload));
    api.get('/student/me').then(setStudent);
  }, []);

  return (
    <div className="container animate-fade-in" style={{ textAlign: 'center', paddingTop: '40px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '8px' }}>Your Student ID</h1>
      <p style={{ color: '#64748b', marginBottom: '40px' }}>Scan this at the mess counter</p>

      <div className="glass-card" style={{ padding: '40px', display: 'inline-block', marginBottom: '32px' }}>
        {qr ? (
          <div style={{ background: 'white', padding: '20px', borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
            <QRCodeSVG value={qr} size={240} />
          </div>
        ) : (
          <div style={{ width: '240px', height: '240px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <p>Generating QR...</p>
          </div>
        )}
      </div>

      {student && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <ShieldCheck size={20} color="#22c55e" />
            <h2 style={{ fontSize: '20px', fontWeight: '600' }}>{student.name}</h2>
          </div>
          <p style={{ color: '#64748b' }}>{student.rollNumber}</p>
          <div style={{ marginTop: '16px', padding: '6px 12px', background: '#f1f5f9', borderRadius: '20px', fontSize: '14px', fontWeight: '500' }}>
            {student.mess?.name}
          </div>
        </div>
      )}
    </div>
  );
}
