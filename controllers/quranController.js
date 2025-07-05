const axios = require('axios');

const reciterServers = {
  alafasy: 'https://server8.mp3quran.net/afs',
  husary: 'https://server7.mp3quran.net/husary',
  sudais: 'https://server11.mp3quran.net/sds',
  minshawi: 'https://server10.mp3quran.net/minsh',
};

exports.getSurahAudio = async (req, res) => {
  const { surahNumber } = req.params;
  const reciter = req.query.reciter || 'alafasy';
  const padded = surahNumber.padStart(3, '0');
  const baseUrl = reciterServers[reciter] || reciterServers['alafasy'];
  const url = `${baseUrl}/${padded}.mp3`;

  try {
    await axios.head(url);
    res.json({ success: true, audioUrl: url });
  } catch (err) {
    const fallback = `${reciterServers['alafasy']}/${padded}.mp3`;
    try {
      await axios.head(fallback);
      res.json({ success: true, audioUrl: fallback, fallback: true });
    } catch {
      res.status(404).json({ success: false, message: 'Audio not found' });
    }
  }
};

exports.getAyahAudio = async (req, res) => {
  const { surahNumber, ayahNumber } = req.params;
  const reciter = req.query.reciter || 'alafasy';
  const paddedSurah = surahNumber.padStart(3, '0');
  const paddedAyah = ayahNumber.padStart(3, '0');
  let path;

  switch (reciter) {
    case 'husary':
      path = `Husary_128kbps/${paddedSurah}${paddedAyah}.mp3`;
      break;
    case 'sudais':
      path = `Abdul_Basit_Murattal_192kbps/${paddedSurah}${paddedAyah}.mp3`;
      break;
    case 'minshawi':
      path = `Minshawi_Mujawwad/${paddedSurah}${paddedAyah}.mp3`;
      break;
    default:
      path = `Alafasy_128kbps/${paddedSurah}${paddedAyah}.mp3`;
  }

  const url = `https://everyayah.com/data/${path}`;

  try {
    await axios.head(url);
    res.json({ success: true, audioUrl: url });
  } catch (err) {
    res.status(404).json({ success: false, message: 'Verse audio not found' });
  }
};