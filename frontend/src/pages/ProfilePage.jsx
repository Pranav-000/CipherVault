import React, { useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage({ notify }) {
  const { user, setUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/auth/profile', {
        fullName,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      setUser(data.user);
      setCurrentPassword('');
      setNewPassword('');
      notify('Profile updated.');
    } catch (err) {
      notify(err.response?.data?.message || 'Update failed.');
    }
  };

  return (
    <form className="card" style={{ maxWidth: 520 }} onSubmit={handleSave}>
      <h2 style={{ marginBottom: 14 }}>Profile & Security</h2>
      <div className="field">
        <label>Email</label>
        <input className="input" value={user?.email || ''} disabled />
      </div>
      <div className="field">
        <label>Full name</label>
        <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </div>
      <div className="field">
        <label>Current password (to change password)</label>
        <input className="input" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
      </div>
      <div className="field">
        <label>New password</label>
        <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
      </div>
      <button className="btn btn-primary">Save Changes</button>
    </form>
  );
}
