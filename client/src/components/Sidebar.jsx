import { useState } from 'react';
import { addVlogger, deleteVlogger } from '../api';
import VloggerCard from './VloggerCard';

export default function Sidebar({
  vloggers,
  vloggerColors,
  activeVloggerIds,
  onToggleVlogger,
  onVloggerAdded,
  onVloggerDeleted,
  onSpotsRefresh,
  unlocatedSpots,
  onEditSpot,
}) {
  const [input, setInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(null);
  const [showUnlocated, setShowUnlocated] = useState(false);

  async function handleAdd(e) {
    e.preventDefault();
    setError(null);
    setAdding(true);
    try {
      const vlogger = await addVlogger(input.trim());
      setInput('');
      onVloggerAdded(vlogger);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(id) {
    try {
      await deleteVlogger(id);
      onVloggerDeleted(id);
    } catch (err) {
      alert(err.response?.data?.error || err.message);
    }
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h1 className="app-title">🗺 FoodMap</h1>
        <p className="app-subtitle">Food vlogger restaurant tracker</p>
      </div>

      <form className="add-form" onSubmit={handleAdd}>
        <input
          type="text"
          className="uid-input"
          placeholder="Bilibili UID or profile URL"
          value={input}
          onChange={e => setInput(e.target.value)}
          disabled={adding}
        />
        <button type="submit" className="btn-add" disabled={adding || !input.trim()}>
          {adding ? 'Adding…' : 'Add Vlogger'}
        </button>
        {error && <p className="form-error">{error}</p>}
      </form>

      <div className="vlogger-list">
        {vloggers.length === 0 && (
          <p className="empty-hint">Add a Bilibili food vlogger to get started.</p>
        )}
        {vloggers.map(v => (
          <VloggerCard
            key={v.id}
            vlogger={v}
            color={vloggerColors[v.id]}
            isActive={activeVloggerIds.has(v.id)}
            onToggle={() => onToggleVlogger(v.id)}
            onDelete={handleDelete}
            onSpotsRefresh={onSpotsRefresh}
          />
        ))}
      </div>

      {unlocatedSpots.length > 0 && (
        <div className="unlocated-section">
          <button
            className="unlocated-toggle"
            onClick={() => setShowUnlocated(p => !p)}
          >
            ⚠ {unlocatedSpots.length} unlocated spot{unlocatedSpots.length > 1 ? 's' : ''}
            {showUnlocated ? ' ▲' : ' ▼'}
          </button>
          {showUnlocated && (
            <ul className="unlocated-list">
              {unlocatedSpots.map(s => (
                <li key={s.id} className="unlocated-item" onClick={() => onEditSpot(s)}>
                  <span className="unlocated-name">{s.restaurant_name}</span>
                  <span className="unlocated-city">{s.city}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
