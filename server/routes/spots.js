const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /api/spots?vlogger_id=X
router.get('/', (req, res) => {
  try {
    const { vlogger_id } = req.query;
    const spots = vlogger_id
      ? db.getSpotsByVlogger.all(vlogger_id)
      : db.getSpots.all();
    res.json(spots);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/spots/:id - Manual correction
router.patch('/:id', (req, res) => {
  const { restaurant_name, address, city, lat, lng } = req.body;
  try {
    db.updateSpot.run({
      id: req.params.id,
      restaurant_name,
      address: address ?? null,
      city: city ?? null,
      lat: lat ?? null,
      lng: lng ?? null,
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/spots/:id
router.delete('/:id', (req, res) => {
  try {
    db.deleteSpot.run(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
