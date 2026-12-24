import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ShieldCheck, LayoutDashboard, FolderLock, Share2, FileText, Users, UserCog, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <ShieldCheck size={22} color="#2dd4bf" />
          <span>CryptoVault</span>
        </div>
        <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <LayoutDashboard size={18} /> Dashboard
        </NavLink>
        <NavLink to="/files" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <FolderLock size={18} /> Encrypted Files
        </NavLink>
        <NavLink to="/shares" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Share2 size={18} /> Share Links
        </NavLink>
        <NavLink to="/audit" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <FileText size={18} /> Audit Logs
        </NavLink>
        {user?.role === 'admin' && (
          <NavLink to="/users" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Users size={18} /> Users (Admin)
          </NavLink>
        )}
        <NavLink to="/profile" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <UserCog size={18} /> Profile
        </NavLink>
      </aside>
      <div className="main-col">
        <header className="topbar">
          <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>
            AES-256-GCM Envelope Encryption
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '0.88rem', color: '#475569' }}>
              {user?.full_name} <span className="badge badge-ok">{user?.role}</span>
            </span>
            <button className="btn btn-outline btn-sm" onClick={handleLogout}>
              <LogOut size={15} /> Logout
            </button>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
