const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());

const SAAVN_URL = ['https:/', '/jiosaavn-api-', 'uj0w.', 'onrender.com'].join('');
const mapaAudios = new Map();

// 1. Busca canciones completas en 320kbps desde tu nuevo servidor JioSaavn
app.get('/buscar', async (req, res) => {
  try {
    const q = req.query.q;
    if (!q) return res.json([]);

    const r = await fetch(SAAVN_URL + '/api/search/songs?limit=25&query=' + encodeURIComponent(q));
    const json = await r.json();
    const lista = (json.data && json.data.results) || [];

    const canciones = lista.map(song => {
      const totalSeg = Number(song.duration || 0);
      const min = Math.floor(totalSeg / 60);
      const seg = String(totalSeg % 60).padStart(2, '0');

      const mejorImg = song.image && song.image.length ? song.image[song.image.length - 1].url : '';
      const mejorAudio = song.downloadUrl && song.downloadUrl.length ? song.downloadUrl[song.downloadUrl.length - 1].url : '';

      if (mejorAudio) mapaAudios.set(song.id, mejorAudio);

      const artistas = song.artists && song.artists.primary
        ? song.artists.primary.map(a => a.name).join(', ')
        : 'Artista';

      return {
        id: song.id,
        titulo: song.name,
        artista: artistas,
        portada: mejorImg,
        duracion: min + ':' + seg
      };
    });

    res.json(canciones);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 2. Entrega la ruta de puente limpio a tu app DSP ELIAS
app.get('/audio/:id', (req, res) => {
  const host = req.get('host');
  res.json({ url: 'https://' + host + '/stream/' + req.params.id });
});

// 3. Transmite el archivo MP4/AAC completo de 320kbps con CORS abierto para el DSP 32-EQ
app.get('/stream/:id', async (req, res) => {
  try {
    const id = req.params.id;
    let audioUrl = mapaAudios.get(id);

    if (!audioUrl) {
      const r = await fetch(SAAVN_URL + '/api/songs/' + id);
      const json = await r.json();
      const song = json.data && json.data[0];
      audioUrl = song && song.downloadUrl && song.downloadUrl.length
        ? song.downloadUrl[song.downloadUrl.length - 1].url
        : null;
    }

    if (!audioUrl) return res.status(404).send('Audio no encontrado');

    const audioRes = await fetch(audioUrl);
    if (audioRes.headers.get('content-length')) {
      res.setHeader('Content-Length', audioRes.headers.get('content-length'));
    }
    res.setHeader('Content-Type', 'audio/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const { Readable } = require('stream');
    Readable.fromWeb(audioRes.body).pipe(res);
  } catch (e) {
    if (!res.headersSent) res.status(500).send(e.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Servidor DSP 320kbps activo en ' + PORT));
