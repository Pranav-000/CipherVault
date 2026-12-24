import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheck, Download } from 'lucide-react';
import api from '../services/api';

export default function SharedDownloadPage() {
  const { token } = useParams();
  const [accessCode, setAccessCode] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleDownload = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('');
    setLoading(true);
    try {
      const res = await api.post(`/files/shared/${token}`, { accessCode }, { responseType: 'blob' });
      const disposition = res.headers['content-disposition'] || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const fileName = match ? decodeURIComponent(match[1]) : 'decrypted-file';
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      window.URL.revokeObjectURL(url);
      setStatus(`Downloaded & verified ${fileName}`);
    } catch (err) {
      setError('Unable to access file. Check passcode, expiration, or download limit.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <form className="auth-card" onSubmit={handleDownload}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#0f766e', fontWeight: 700, marginBottom: 8 }}>
          <ShieldCheck size={24} /> CryptoVault Share
        </div>
        <h1>Download Shared File</h1>
        <p className="sub">Server decrypts and verifies SHA-256 integrity before delivery.</p>
        {error && <div className="badge badge-err" style={{ marginBottom: 12, padding: 8 }}>{error}</div>}
        {status && <div className="badge badge-ok" style={{ marginBottom: 12, padding: 8 }}>{status}</div>}
        <div className="field">
          <label>Access Code (if required)</label>
          <input className="input" value={accessCode} onChange={(e) => setAccessCode(e.target.value)} placeholder="Enter passcode" />
        </div>
        <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
          <Download size={16} /> {loading ? 'Verifying...' : 'Download File'}
        </button>
      </form>
    </div>
  );
}
