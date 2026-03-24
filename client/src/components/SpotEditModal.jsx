import { useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { updateSpot } from '../api';
import 'leaflet/dist/leaflet.css';

// Red icon for the editable pin
const editIcon = L.divIcon({
  html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="24" height="36">
    <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24s12-15 12-24C24 5.4 18.6 0 12 0z" fill="#e74c3c" stroke="white" stroke-width="1.5"/>
    <circle cx="12" cy="12" r="5" fill="white" opacity="0.9"/>
  </svg>`,
  className: '',
  iconSize: [24, 36],
  iconAnchor: [12, 36],
});

function DraggableMarker({ position, onMove }) {
  const [pos, setPos] = useState(position);

  const eventHandlers = {
    dragend(e) {
      const latlng = e.target.getLatLng();
      setPos(latlng);
      onMove(latlng.lat, latlng.lng);
    },
  };

  return <Marker position={pos} icon={editIcon} draggable eventHandlers={eventHandlers} />;
}

function ClickToPlace({ onPlace }) {
  useMapEvents({
    click(e) {
      onPlace(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function SpotEditModal({ spot, onClose, onSaved }) {
  const defaultLat = spot.lat ?? 35;
  const defaultLng = spot.lng ?? 105;

  const [name, setName] = useState(spot.restaurant_name);
  const [address, setAddress] = useState(spot.address || '');
  const [city, setCity] = useState(spot.city || '');
  const [lat, setLat] = useState(defaultLat);
  const [lng, setLng] = useState(defaultLng);
  const [saving, setSaving] = useState(false);

  const handleMove = useCallback((newLat, newLng) => {
    setLat(newLat);
    setLng(newLng);
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      await updateSpot(spot.id, { restaurant_name: name, address, city, lat, lng });
      onSaved();
      onClose();
    } catch (err) {
      alert(err.response?.data?.error || err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Edit Spot</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label>Restaurant Name</label>
            <input value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Address</label>
            <input value={address} onChange={e => setAddress(e.target.value)} />
          </div>
          <div className="form-group">
            <label>City</label>
            <input value={city} onChange={e => setCity(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Coordinates ({lat.toFixed(5)}, {lng.toFixed(5)})</label>
            <p className="coords-hint">Drag the pin or click the map to set location.</p>
          </div>
          <div className="edit-map-container">
            <MapContainer
              center={[defaultLat, defaultLng]}
              zoom={spot.lat ? 14 : 4}
              style={{ height: '280px', width: '100%', borderRadius: '6px' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <ClickToPlace onPlace={handleMove} />
              <DraggableMarker position={[lat, lng]} onMove={handleMove} />
            </MapContainer>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn-cancel" onClick={onClose}>Cancel</button>
          <button className="btn-save" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
