const express = require('express');
const router = express.Router();
const db = require('../db');
const { parseUid, fetchVloggerInfo, fetchVloggerVideos } = require('../services/bilibili');
const { extractRestaurantsFromVideo } = require('../services/claude');
const { geocode } = require('../services/geocoding');

// In-memory sync status tracker
const syncJobs = {}; // { vloggerId: { running, processed, total, error } }

// GET /api/vloggers
router.get('/', (req, res) => {
  try {
    const vloggers = db.getVloggers.all();
    res.json(vloggers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vloggers - Add vlogger by UID or URL
router.post('/', async (req, res) => {
  const { uid_or_url } = req.body;
  if (!uid_or_url) return res.status(400).json({ error: 'uid_or_url is required' });

  let uid;
  try {
    uid = parseUid(uid_or_url);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  // Check if already exists
  const existing = db.getVloggerByUid.get(uid);
  if (existing) return res.status(409).json({ error: 'Vlogger already added', vlogger: existing });

  try {
    const info = await fetchVloggerInfo(uid);
    const result = db.insertVlogger.run({ name: info.name, bilibili_uid: uid, avatar_url: info.avatar_url });
    const vlogger = db.getVloggerById.get(result.lastInsertRowid);
    res.status(201).json(vlogger);
  } catch (err) {
    console.error('[POST /vloggers]', err.message);
    res.status(502).json({ error: `Failed to fetch Bilibili info: ${err.message}` });
  }
});

// DELETE /api/vloggers/:id
router.delete('/:id', (req, res) => {
  try {
    db.deleteVlogger.run(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/vloggers/:id/status
router.get('/:id/status', (req, res) => {
  const id = parseInt(req.params.id);
  const dbStatus = db.getVloggerStatus.get(id, id, id);
  const job = syncJobs[id] || { running: false };
  res.json({ ...dbStatus, ...job });
});

// GET /api/vloggers/:id/videos
router.get('/:id/videos', (req, res) => {
  try {
    const videos = db.getVideosByVlogger.all(req.params.id);
    res.json(videos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vloggers/:id/sync - Trigger async pipeline
router.post('/:id/sync', async (req, res) => {
  const id = parseInt(req.params.id);
  const vlogger = db.getVloggerById.get(id);
  if (!vlogger) return res.status(404).json({ error: 'Vlogger not found' });

  if (syncJobs[id]?.running) {
    return res.status(409).json({ error: 'Sync already in progress' });
  }

  // Respond immediately
  syncJobs[id] = { running: true, processed: 0, total: 0, error: null };
  res.status(202).json({ ok: true, message: 'Sync started' });

  // Run pipeline asynchronously
  runSyncPipeline(id, vlogger).catch(err => {
    console.error(`[sync] Pipeline error for vlogger ${id}:`, err.message);
    if (syncJobs[id]) {
      syncJobs[id].running = false;
      syncJobs[id].error = err.message;
    }
  });
});

async function runSyncPipeline(vloggerId, vlogger) {
  try {
    // Get already-known bvids for incremental sync
    const knownRows = db.getBvidsByVlogger.all(vloggerId);
    const knownBvids = new Set(knownRows.map(r => r.bvid));

    console.log(`[sync] Fetching videos for ${vlogger.name} (UID: ${vlogger.bilibili_uid})...`);
    const newVideos = await fetchVloggerVideos(vlogger.bilibili_uid, knownBvids);
    console.log(`[sync] Found ${newVideos.length} new videos.`);

    // Insert new videos into DB
    for (const v of newVideos) {
      db.insertVideo.run({ vlogger_id: vloggerId, ...v });
    }

    // Process all unprocessed videos
    const unprocessed = db.getUnprocessedVideos.all(vloggerId);
    syncJobs[vloggerId].total = unprocessed.length;
    console.log(`[sync] Processing ${unprocessed.length} unprocessed videos...`);

    for (const video of unprocessed) {
      try {
        const visits = await extractRestaurantsFromVideo(video.title, video.description);

        for (const visit of visits) {
          const coords = await geocode({
            restaurant_name: visit.restaurant_name,
            city: visit.city,
            country: visit.country,
          });

          db.insertSpot.run({
            video_id: video.id,
            vlogger_id: vloggerId,
            restaurant_name: visit.restaurant_name,
            address: visit.address || null,
            city: visit.city || null,
            country: visit.country || 'China',
            lat: coords?.lat ?? null,
            lng: coords?.lng ?? null,
            cuisine_type: visit.cuisine_type || null,
            notes: visit.notes || null,
          });
        }

        db.markVideoProcessed.run(video.id);
        syncJobs[vloggerId].processed++;
        console.log(`[sync] ${video.title} → ${visits.length} spot(s)`);
      } catch (err) {
        console.error(`[sync] Error processing video ${video.bvid}:`, err.message);
        // Mark as processed anyway to avoid infinite retry
        db.markVideoProcessed.run(video.id);
        syncJobs[vloggerId].processed++;
      }
    }

    syncJobs[vloggerId].running = false;
    console.log(`[sync] Done for ${vlogger.name}.`);
  } catch (err) {
    syncJobs[vloggerId].running = false;
    syncJobs[vloggerId].error = err.message;
    throw err;
  }
}

module.exports = router;
