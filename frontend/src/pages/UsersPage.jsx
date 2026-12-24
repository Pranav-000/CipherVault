import React, { useEffect, useState } from 'react';
import api from '../services/api';

export default function UsersPage({ notify }) {
  const [users, setUsers] = useState([]);

  const load = () => api.get('/dashboard/users').then((res) => setUsers(res.data.users));
  useEffect(() => { load(); }, []);

  const toggleActive = async (u) => {
    await api.patch(`/dashboard/users/${u.id}`, { isActive: !u.is_active });
    notify('User status updated.');
    load();
  };

  return (
    <div className="card">
      <h2 style={{ marginBottom: 14 }}>User Management (Admin)</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Used Storage</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.full_name}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td>{(u.used_bytes / 1024).toFixed(1)} KB</td>
                <td><span className={`badge ${u.is_active ? 'badge-ok' : 'badge-err'}`}>{u.is_active ? 'Active' : 'Disabled'}</span></td>
                <td>
                  <button className="btn btn-outline btn-sm" onClick={() => toggleActive(u)}>
                    {u.is_active ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
