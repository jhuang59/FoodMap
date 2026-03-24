export default function SpotPopup({ spot, onEdit, onDelete }) {
  return (
    <div className="spot-popup">
      <h3>{spot.restaurant_name}</h3>
      {spot.cuisine_type && <p className="cuisine">{spot.cuisine_type}</p>}
      {spot.city && (
        <p className="location">
          {[spot.address, spot.city, spot.country].filter(Boolean).join(', ')}
        </p>
      )}
      {spot.notes && <p className="notes">{spot.notes}</p>}
      <p className="vlogger-name">By: {spot.vlogger_name}</p>
      {spot.video_url && (
        <a href={spot.video_url} target="_blank" rel="noreferrer" className="video-link">
          Watch on Bilibili ↗
        </a>
      )}
      <div className="popup-actions">
        <button onClick={() => onEdit(spot)} className="btn-edit">Edit Location</button>
        <button onClick={() => onDelete(spot.id)} className="btn-delete">Delete</button>
      </div>
    </div>
  );
}
