import { useEffect, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import SpotPopup from './SpotPopup';

// Fix Leaflet default icon paths broken by bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Color palette for distinguishing vloggers
const COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#e67e22'];

function createColorIcon(color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="24" height="36">
    <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24s12-15 12-24C24 5.4 18.6 0 12 0z" fill="${color}" stroke="white" stroke-width="1.5"/>
    <circle cx="12" cy="12" r="5" fill="white" opacity="0.8"/>
  </svg>`;
  return L.divIcon({
    html: svg,
    className: '',
    iconSize: [24, 36],
    iconAnchor: [12, 36],
    popupAnchor: [0, -36],
  });
}

// Auto-fit map bounds to show all visible spots
function FitBounds({ spots }) {
  const map = useMap();
  const prevCount = useRef(0);

  useEffect(() => {
    const located = spots.filter(s => s.lat != null && s.lng != null);
    if (located.length === 0 || located.length === prevCount.current) return;
    prevCount.current = located.length;

    const bounds = L.latLngBounds(located.map(s => [s.lat, s.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
  }, [spots, map]);

  return null;
}

export default function Map({ spots, vloggerColors, onEditSpot, onDeleteSpot }) {
  const located = useMemo(() => spots.filter(s => s.lat != null && s.lng != null), [spots]);

  return (
    <MapContainer
      center={[35, 105]}
      zoom={4}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds spots={located} />
      {located.map(spot => (
        <Marker
          key={spot.id}
          position={[spot.lat, spot.lng]}
          icon={createColorIcon(vloggerColors[spot.vlogger_id] || COLORS[0])}
        >
          <Popup maxWidth={280}>
            <SpotPopup
              spot={spot}
              onEdit={onEditSpot}
              onDelete={onDeleteSpot}
            />
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}

export { COLORS };
