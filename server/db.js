const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'database.sqlite'));

// Enable foreign keys and WAL mode for better performance
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

// Schema initialization
db.exec(`
  CREATE TABLE IF NOT EXISTS vloggers (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    name         TEXT    NOT NULL,
    bilibili_uid TEXT    NOT NULL UNIQUE,
    avatar_url   TEXT,
    created_at   TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS videos (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    vlogger_id   INTEGER NOT NULL REFERENCES vloggers(id) ON DELETE CASCADE,
    bvid         TEXT    NOT NULL UNIQUE,
    title        TEXT    NOT NULL,
    description  TEXT,
    url          TEXT,
    published_at TEXT,
    processed    INTEGER DEFAULT 0,
    created_at   TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS spots (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    video_id        INTEGER NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    vlogger_id      INTEGER NOT NULL REFERENCES vloggers(id) ON DELETE CASCADE,
    restaurant_name TEXT    NOT NULL,
    address         TEXT,
    city            TEXT,
    country         TEXT    DEFAULT 'China',
    lat             REAL,
    lng             REAL,
    cuisine_type    TEXT,
    notes           TEXT,
    manual_override INTEGER DEFAULT 0,
    created_at      TEXT    DEFAULT (datetime('now'))
  );
`);

// --- Vlogger queries ---
const getVloggers = db.prepare(`
  SELECT v.*, COUNT(s.id) as spot_count
  FROM vloggers v
  LEFT JOIN spots s ON s.vlogger_id = v.id
  GROUP BY v.id
  ORDER BY v.created_at DESC
`);

const getVloggerById = db.prepare(`SELECT * FROM vloggers WHERE id = ?`);
const getVloggerByUid = db.prepare(`SELECT * FROM vloggers WHERE bilibili_uid = ?`);

const insertVlogger = db.prepare(`
  INSERT INTO vloggers (name, bilibili_uid, avatar_url)
  VALUES (@name, @bilibili_uid, @avatar_url)
`);

const deleteVlogger = db.prepare(`DELETE FROM vloggers WHERE id = ?`);

const getVloggerStatus = db.prepare(`
  SELECT
    (SELECT COUNT(*) FROM videos WHERE vlogger_id = ?) AS total_videos,
    (SELECT COUNT(*) FROM videos WHERE vlogger_id = ? AND processed = 1) AS processed_videos,
    (SELECT COUNT(*) FROM spots WHERE vlogger_id = ?) AS spots_found
`);

// --- Video queries ---
const getVideosByVlogger = db.prepare(`
  SELECT v.*, COUNT(s.id) as spot_count
  FROM videos v
  LEFT JOIN spots s ON s.video_id = v.id
  WHERE v.vlogger_id = ?
  GROUP BY v.id
  ORDER BY v.published_at DESC
`);

const getUnprocessedVideos = db.prepare(`
  SELECT * FROM videos WHERE vlogger_id = ? AND processed = 0
`);

const getBvidsByVlogger = db.prepare(`
  SELECT bvid FROM videos WHERE vlogger_id = ?
`);

const insertVideo = db.prepare(`
  INSERT OR IGNORE INTO videos (vlogger_id, bvid, title, description, url, published_at)
  VALUES (@vlogger_id, @bvid, @title, @description, @url, @published_at)
`);

const markVideoProcessed = db.prepare(`
  UPDATE videos SET processed = 1 WHERE id = ?
`);

// --- Spot queries ---
const getSpots = db.prepare(`
  SELECT s.*, vl.name as vlogger_name, vi.title as video_title, vi.url as video_url, vi.bvid
  FROM spots s
  JOIN vloggers vl ON vl.id = s.vlogger_id
  JOIN videos vi ON vi.id = s.video_id
  ORDER BY s.created_at DESC
`);

const getSpotsByVlogger = db.prepare(`
  SELECT s.*, vl.name as vlogger_name, vi.title as video_title, vi.url as video_url, vi.bvid
  FROM spots s
  JOIN vloggers vl ON vl.id = s.vlogger_id
  JOIN videos vi ON vi.id = s.video_id
  WHERE s.vlogger_id = ?
  ORDER BY s.created_at DESC
`);

const insertSpot = db.prepare(`
  INSERT INTO spots (video_id, vlogger_id, restaurant_name, address, city, country, lat, lng, cuisine_type, notes)
  VALUES (@video_id, @vlogger_id, @restaurant_name, @address, @city, @country, @lat, @lng, @cuisine_type, @notes)
`);

const updateSpot = db.prepare(`
  UPDATE spots
  SET restaurant_name = @restaurant_name,
      address = @address,
      city = @city,
      lat = @lat,
      lng = @lng,
      manual_override = 1
  WHERE id = @id
`);

const deleteSpot = db.prepare(`DELETE FROM spots WHERE id = ?`);

module.exports = {
  // vloggers
  getVloggers,
  getVloggerById,
  getVloggerByUid,
  insertVlogger,
  deleteVlogger,
  getVloggerStatus,
  // videos
  getVideosByVlogger,
  getUnprocessedVideos,
  getBvidsByVlogger,
  insertVideo,
  markVideoProcessed,
  // spots
  getSpots,
  getSpotsByVlogger,
  insertSpot,
  updateSpot,
  deleteSpot,
};
