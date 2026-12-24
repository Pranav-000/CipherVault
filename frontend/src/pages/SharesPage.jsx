import React, { useEffect, useState } from 'react';
import { Copy, Check } from 'lucide-react';
import api from '../services/api';

export default function SharesPage({ notify }) {
  const [shares, setShares] = useState([]);
  const [copiedId, setCopiedId] = useState(null);

  const load = () => {
    api.get('/files/shares/list').then((res) => setShares(res.data.shares));
  };

  useEffect(() => { load(); }, []);

  const getShareUrl = (token) => `${window.location.origin}/shared/${token}`;

  const copyLink = async (share) => {
    const url = getShareUrl(share.share_token);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const el = document.createElement('textarea');
        el.value = url;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedId(share.id);
      notify('Share link copied to clipboard.');
      setTimeout(() => setCopiedId((prev) => (prev === share.id ? null : prev)), 2000);
    } catch {
      notify('Could not copy link automatically.');
    }
  };

  const revoke = async (id) => {
    await api.post(`/files/shares/${id}/revoke`);
    notify('Share link revoked.');
    load();
  };

  return (
    <div className="card">
      <h2 style={{ marginBottom: 14 }}>Share Links</h2>
      {shares.length === 0 ? (
        <p style={{ color: '#64748b' }}>No share links created yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>File</th>
                <th>Token</th>
                <th>Downloads</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {shares.map((s) => (
                <tr key={s.id}>
                  <td>{s.original_name}</td>
                  <td className="mono">{s.share_token.slice(0, 14)}…</td>
                  <td>{s.downloads_used}{s.max_downloads ? ` / ${s.max_downloads}` : ''}</td>
                  <td>{s.expires_at ? new Date(s.expires_at).toLocaleString() : 'Never'}</td>
                  <td>
                    <span className={`badge ${s.is_revoked ? 'badge-err' : 'badge-ok'}`}>
                      {s.is_revoked ? 'Revoked' : 'Active'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => copyLink(s)}
                      >
                        {copiedId === s.id ? <Check size={14} /> : <Copy size={14} />}
                        {copiedId === s.id ? 'Copied' : 'Copy Link'}
                      </button>
                      {!s.is_revoked && (
                        <button className="btn btn-danger btn-sm" onClick={() => revoke(s.id)}>
                          Revoke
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
  );
}
