// File: routes/quranRoutes.js
const express = require('express');
const router = express.Router();
const { getSurahAudio, getAyahAudio } = require('../controllers/quranController');

// GET /api/quran/audio/surah/:number?reciter=
router.get('/audio/surah/:number', getSurahAudio);

// GET /api/quran/audio/ayah/:surah/:ayah?reciter=
router.get('/audio/ayah/:surah/:ayah', getAyahAudio);

module.exports = router;
