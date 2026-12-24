import React, { useEffect, useState } from 'react';
import api from '../services/api';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/stats')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="card">Loading dashboard statistics...</div>;
  const { stats, recentLogs } = data || { stats: {}, recentLogs: [] };

  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>Security Dashboard</h2>
      <div className="stats-grid">
        <div className="card">
          <div className="stat-label">Encrypted Files</div>
          <div className="stat-value">{stats.totalFiles ?? 0}</div>
        </div>
        <div className="card">
          <div className="stat-label">Storage Used</div>
          <div className="stat-value">{formatBytes(stats.totalBytes)}</div>
        </div>
        <div className="card">
          <div className="stat-label">Active Share Links</div>
          <div className="stat-value">{stats.activeShares ?? 0}</div>
        </div>
        <div className="card">
          <div className="stat-label">Verified Downloads</div>
          <div className="stat-value">{stats.totalDownloads ?? 0}</div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: 12 }}>Recent Cryptographic Audit Activity</h3>
        {recentLogs.length === 0 ? (
          <p style={{ color: '#64748b' }}>No audit events recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Action</th>
                  <th>User</th>
                  <th>Details</th>
                  <th>Status</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="mono">{log.action}</td>
                    <td>{log.user_email || 'Guest'}</td>
                    <td>{log.details}</td>
                    <td><span className={`badge ${log.status === 'success' ? 'badge-ok' : 'badge-err'}`}>{log.status}</span></td>
                    <td>{new Date(log.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
