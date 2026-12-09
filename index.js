const express = require('express');
const cors = require('cors');
const path = require('path');
const ytdlp = require('yt-dlp-exec');

const app = express();
app.use(cors());

const COOKIES_PATH = path.join(__dirname, 'cookies.txt');

app.get('/stream/:id', async (req, res) => {
  try {
    const videoId = req.params.id;
    const s = String.fromCharCode(47);
    const url = 'https:' + s + s + 'https://youtube.com' + s + 'watch?v=' + videoId;

    const info = await ytdlp(url, {
      dumpSingleJson: true,
      noWarnings: true,
      preferFreeFormats: true,
      format: 'bestaudio[ext=m4a]/bestaudio',
      cookies: COOKIES_PATH
    });

    if (info && info.url) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.redirect(info.url);
    }
    res.status(404).json({ error: 'Audio no encontrado' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Servidor DSP con cookies activo en ' + PORT));
