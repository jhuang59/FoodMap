import { useState, useEffect } from 'react';
import { syncVlogger, getVloggerStatus } from '../api';

export default function VloggerCard({ vlogger, color, isActive, onToggle, onDelete, onSpotsRefresh }) {
  const [syncing, setSyncing] = useState(false);
  const [status, setStatus] = useState(null);

  // Poll status while syncing
  useEffect(() => {
    if (!syncing) return;
    const interval = setInterval(async () => {
      try {
        const s = await getVloggerStatus(vlogger.id);
        setStatus(s);
        if (!s.running) {
          setSyncing(false);
          onSpotsRefresh();
        }
      } catch {
        setSyncing(false);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [syncing, vlogger.id, onSpotsRefresh]);

  async function handleSync() {
    try {
      setSyncing(true);
      await syncVlogger(vlogger.id);
      const s = await getVloggerStatus(vlogger.id);
      setStatus(s);
      if (!s.running) {
        setSyncing(false);
        onSpotsRefresh();
      }
    } catch (err) {
      alert(err.response?.data?.error || err.message);
      setSyncing(false);
    }
  }

  const progress = status && status.total_videos > 0
    ? Math.round((status.processed_videos / status.total_videos) * 100)
    : null;

  return (
    <div className={`vlogger-card ${isActive ? 'active' : ''}`}>
      <div className="vlogger-card-header">
        <span
          className="vlogger-color-dot"
          style={{ background: color }}
          title="Toggle visibility"
          onClick={onToggle}
        />
        {vlogger.avatar_url && (
          <img src={vlogger.avatar_url} alt={vlogger.name} className="vlogger-avatar" />
        )}
        <div className="vlogger-info" onClick={onToggle}>
          <span className="vlogger-name">{vlogger.name}</span>
          <span className="vlogger-spots">{vlogger.spot_count} spots</span>
        </div>
        <div className="vlogger-actions">
          <button
            className="btn-sync"
            onClick={handleSync}
            disabled={syncing}
            title="Fetch new videos and extract spots"
          >
            {syncing ? '⟳' : '↻'}
          </button>
          <button
            className="btn-delete-vlogger"
            onClick={() => {
              if (confirm(`Remove ${vlogger.name} and all their spots?`)) onDelete(vlogger.id);
            }}
            title="Remove vlogger"
          >
            ×
          </button>
        </div>
      </div>
      {syncing && status && (
        <div className="sync-progress">
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress ?? 0}%` }} />
          </div>
          <span className="progress-label">
            {status.processed_videos}/{status.total_videos} videos · {status.spots_found} spots
          </span>
        </div>
      )}
    </div>
  );
}
