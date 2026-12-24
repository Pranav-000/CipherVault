import React, { useEffect, useState } from 'react';
import { Upload, Download, Share2, Trash2, Edit3 } from 'lucide-react';
import api from '../services/api';
import ConfirmModal from '../components/ConfirmModal';

export default function FilesPage({ notify }) {
  const [files, setFiles] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('created_at');
  const [loading, setLoading] = useState(true);

  const [uploadFileObj, setUploadFileObj] = useState(null);
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [shareTarget, setShareTarget] = useState(null);
  const [shareForm, setShareForm] = useState({ expiresInHours: 72, maxDownloads: '', accessCode: '', permission: 'download' });
  const [createdShareUrl, setCreatedShareUrl] = useState('');

  const fetchFiles = async (page = 1) => {
    setLoading(true);
    try {
      const { data } = await api.get('/files', { params: { page, limit: 8, search, filter, sortBy } });
      setFiles(data.files);
      setPagination(data.pagination);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles(1);
  }, [search, filter, sortBy]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadFileObj) return notify('Choose a file first.');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFileObj);
      fd.append('description', description);
      await api.post('/files/upload', fd);
      setUploadFileObj(null);
      setDescription('');
      notify('File encrypted with AES-256-GCM and uploaded.');
      fetchFiles(1);
    } catch (err) {
      notify(err.response?.data?.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (file) => {
    try {
      const res = await api.get(`/files/${file.id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = file.original_name;
      a.click();
      window.URL.revokeObjectURL(url);
      notify(`SHA-256 verified & downloaded ${file.original_name}`);
      fetchFiles(pagination.page);
    } catch (err) {
      notify('Download/decryption failed.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/files/${deleteTarget.id}`);
    setDeleteTarget(null);
    notify('File deleted.');
    fetchFiles(pagination.page);
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    await api.put(`/files/${editTarget.id}`, {
      originalName: editTarget.original_name,
      description: editTarget.description,
    });
    setEditTarget(null);
    notify('Metadata updated.');
    fetchFiles(pagination.page);
  };

  const createShareLink = async (e) => {
    e.preventDefault();
    const { data } = await api.post(`/files/${shareTarget.id}/share`, shareForm);
    const url = `${window.location.origin}/shared/${data.shareToken}`;
    setCreatedShareUrl(url);
    notify('Zero-trust share link generated.');
  };

  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>Encrypted Vault</h2>

      <form className="card" onSubmit={handleUpload} style={{ marginBottom: 20 }}>
        <h3 style={{ marginBottom: 12 }}>Encrypt & Upload File</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'end' }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Select file</label>
            <input className="input" type="file" onChange={(e) => setUploadFileObj(e.target.files?.[0] || null)} />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Description (optional)</label>
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Project report, keys..." />
          </div>
          <button className="btn btn-primary" disabled={uploading}>
            <Upload size={16} /> {uploading ? 'Encrypting...' : 'Encrypt & Upload'}
          </button>
        </div>
      </form>

      <div className="card">
        <div className="toolbar">
          <input className="input" style={{ maxWidth: 280 }} placeholder="Search name, hash, notes..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <div style={{ display: 'flex', gap: 10 }}>
            <select className="select" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All Files</option>
              <option value="shared">Shared</option>
              <option value="documents">Documents</option>
              <option value="images">Images</option>
            </select>
            <select className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="created_at">Newest</option>
              <option value="original_name">Name</option>
              <option value="size_bytes">Size</option>
              <option value="download_count">Downloads</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p>Loading encrypted files...</p>
        ) : files.length === 0 ? (
          <p style={{ color: '#64748b' }}>No encrypted files found. Upload a file above to get started.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>File</th>
                  <th>SHA-256 Digest</th>
                  <th>Cipher</th>
                  <th>Downloads</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <strong>{f.original_name}</strong>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{(f.size_bytes / 1024).toFixed(1)} KB • {f.owner_name}</div>
                    </td>
                    <td className="mono">{f.sha256_hash.slice(0, 16)}…</td>
                    <td><span className="badge badge-ok">{f.encryption_algo}</span></td>
                    <td>{f.download_count}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => handleDownload(f)} title="Decrypt & Download"><Download size={14} /></button>
                        <button className="btn btn-outline btn-sm" onClick={() => { setShareTarget(f); setCreatedShareUrl(''); }} title="Share"><Share2 size={14} /></button>
                        <button className="btn btn-outline btn-sm" onClick={() => setEditTarget({ ...f })} title="Edit"><Edit3 size={14} /></button>
                        <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(f)} title="Delete"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Page {pagination.page} of {pagination.totalPages}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-outline btn-sm" disabled={pagination.page <= 1} onClick={() => fetchFiles(pagination.page - 1)}>Prev</button>
            <button className="btn btn-outline btn-sm" disabled={pagination.page >= pagination.totalPages} onClick={() => fetchFiles(pagination.page + 1)}>Next</button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete Encrypted File"
        message={`Permanently remove "${deleteTarget?.original_name}" and its ciphertext?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {editTarget && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={saveEdit}>
            <h3 style={{ marginBottom: 12 }}>Edit File Metadata</h3>
            <div className="field">
              <label>File name</label>
              <input className="input" value={editTarget.original_name} onChange={(e) => setEditTarget({ ...editTarget, original_name: e.target.value })} />
            </div>
            <div className="field">
              <label>Description</label>
              <input className="input" value={editTarget.description || ''} onChange={(e) => setEditTarget({ ...editTarget, description: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-outline" onClick={() => setEditTarget(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}

      {shareTarget && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={createShareLink}>
            <h3 style={{ marginBottom: 12 }}>Share "{shareTarget.original_name}"</h3>
            <div className="field">
              <label>Expires in (hours, 0 = never)</label>
              <input className="input" type="number" value={shareForm.expiresInHours} onChange={(e) => setShareForm({ ...shareForm, expiresInHours: e.target.value })} />
            </div>
            <div className="field">
              <label>Max downloads (optional)</label>
              <input className="input" type="number" value={shareForm.maxDownloads} onChange={(e) => setShareForm({ ...shareForm, maxDownloads: e.target.value })} placeholder="Unlimited" />
            </div>
            <div className="field">
              <label>Access passcode (optional)</label>
              <input className="input" value={shareForm.accessCode} onChange={(e) => setShareForm({ ...shareForm, accessCode: e.target.value })} placeholder="e.g. 948210" />
            </div>
            {createdShareUrl && (
              <div className="card" style={{ marginBottom: 12, background: '#f0fdfa' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>Share URL:</div>
                <div className="mono" style={{ wordBreak: 'break-all' }}>{createdShareUrl}</div>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-outline" onClick={() => setShareTarget(null)}>Close</button>
              <button type="submit" className="btn btn-primary">Generate Link</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
