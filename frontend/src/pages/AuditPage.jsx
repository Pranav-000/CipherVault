import React, { useEffect, useState } from 'react';
import api from '../services/api';

export default function AuditPage() {
  const [logs, setLogs] = useState([]);
  const [action, setAction] = useState('');

  useEffect(() => {
    api.get('/dashboard/audit-logs', { params: { action } }).then((res) => setLogs(res.data.logs));
  }, [action]);

  return (
    <div className="card">
      <div className="toolbar">
        <h2>Audit Logs</h2>
        <select className="select" style={{ maxWidth: 220 }} value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">All Actions</option>
          <option value="LOGIN">LOGIN</option>
          <option value="UPLOAD_ENCRYPT">UPLOAD_ENCRYPT</option>
          <option value="DOWNLOAD_DECRYPT">DOWNLOAD_DECRYPT</option>
          <option value="SHARE_CREATE">SHARE_CREATE</option>
          <option value="FILE_DELETE">FILE_DELETE</option>
        </select>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Action</th>
              <th>User</th>
              <th>Details</th>
              <th>IP</th>
              <th>Status</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="mono">{l.action}</td>
                <td>{l.user_email || 'Guest'}</td>
                <td>{l.details}</td>
                <td className="mono">{l.ip_address}</td>
                <td><span className={`badge ${l.status === 'success' ? 'badge-ok' : 'badge-err'}`}>{l.status}</span></td>
                <td>{new Date(l.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
