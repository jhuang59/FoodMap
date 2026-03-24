import { useState, useEffect, useMemo, useCallback } from 'react';
import { getVloggers, getSpots, deleteSpot } from './api';
import Map, { COLORS } from './components/Map';
import Sidebar from './components/Sidebar';
import SpotEditModal from './components/SpotEditModal';
import './App.css';

export default function App() {
  const [vloggers, setVloggers] = useState([]);
  const [spots, setSpots] = useState([]);
  const [activeVloggerIds, setActiveVloggerIds] = useState(new Set());
  const [editingSpot, setEditingSpot] = useState(null);

  // Assign a stable color per vlogger id
  const vloggerColors = useMemo(() => {
    const map = {};
    vloggers.forEach((v, i) => { map[v.id] = COLORS[i % COLORS.length]; });
    return map;
  }, [vloggers]);

  const loadVloggers = useCallback(async () => {
    try {
      const data = await getVloggers();
      setVloggers(data);
      setActiveVloggerIds(prev => {
        const next = new Set(prev);
        data.forEach(v => next.add(v.id));
        return next;
      });
    } catch (err) {
      console.error('Failed to load vloggers:', err.message);
    }
  }, []);

  const loadSpots = useCallback(async () => {
    try {
      const data = await getSpots();
      setSpots(data);
    } catch (err) {
      console.error('Failed to load spots:', err.message);
    }
  }, []);

  useEffect(() => {
    loadVloggers();
    loadSpots();
  }, [loadVloggers, loadSpots]);

  function toggleVlogger(id) {
    setActiveVloggerIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleVloggerAdded(vlogger) {
    setVloggers(prev => [vlogger, ...prev]);
    setActiveVloggerIds(prev => new Set([...prev, vlogger.id]));
  }

  function handleVloggerDeleted(id) {
    setVloggers(prev => prev.filter(v => v.id !== id));
    setActiveVloggerIds(prev => { const s = new Set(prev); s.delete(id); return s; });
    setSpots(prev => prev.filter(s => s.vlogger_id !== id));
  }

  async function handleDeleteSpot(id) {
    try {
      await deleteSpot(id);
      setSpots(prev => prev.filter(s => s.id !== id));
    } catch (err) {
      alert(err.message);
    }
  }

  const visibleSpots = useMemo(
    () => spots.filter(s => activeVloggerIds.has(s.vlogger_id)),
    [spots, activeVloggerIds]
  );

  const unlocatedSpots = useMemo(
    () => visibleSpots.filter(s => s.lat == null || s.lng == null),
    [visibleSpots]
  );

  function handleSpotsRefresh() {
    loadVloggers();
    loadSpots();
  }

  return (
    <div className="app-layout">
      <Sidebar
        vloggers={vloggers}
        vloggerColors={vloggerColors}
        activeVloggerIds={activeVloggerIds}
        onToggleVlogger={toggleVlogger}
        onVloggerAdded={handleVloggerAdded}
        onVloggerDeleted={handleVloggerDeleted}
        onSpotsRefresh={handleSpotsRefresh}
        unlocatedSpots={unlocatedSpots}
        onEditSpot={setEditingSpot}
      />
      <main className="map-container">
        <Map
          spots={visibleSpots}
          vloggerColors={vloggerColors}
          onEditSpot={setEditingSpot}
          onDeleteSpot={handleDeleteSpot}
        />
      </main>
      {editingSpot && (
        <SpotEditModal
          spot={editingSpot}
          onClose={() => setEditingSpot(null)}
          onSaved={handleSpotsRefresh}
        />
      )}
    </div>
  );
}
