const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());

const hostAudius = ['discoveryprovider', 'audius', 'co'].join('.');

// 1. Buscador directo en Audius (cero bloqueos, resultados reales con portada y duración)
app.get('/buscar', async (req, res) => {
  try {
    const q = req.query.q;
    if (!q) return res.json([]);

    const url = 'https://' + hostAudius + '/v1/tracks/search?query=' + encodeURIComponent(q) + '&app_name=DSP_ELIAS';
    const r = await fetch(url);
    const json = await r.json();

    const canciones = (json.data || []).slice(0, 25).map(track => {
      const min = Math.floor(track.duration / 60);
      const seg = String(track.duration % 60).padStart(2, '0');
      return {
        id: track.id,
        titulo: track.title,
        artista: track.user ? track.user.name : 'Artista',
        portada: track.artwork ? (track.artwork['480x480'] || track.artwork['150x150']) : '',
        duracion: min + ':' + seg
      };
    });

    res.json(canciones);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 2. Entrega la ruta de nuestro puente de audio
app.get('/audio/:id', (req, res) => {
  const host = req.get('host');
  res.json({ url: 'https://' + host + '/stream/' + req.params.id });
});

// 3. Transmisión directa del MP3 completo con permisos CORS para el DSP 32-EQ
app.get('/stream/:id', async (req, res) => {
  try {
    const streamUrl = 'https://' + hostAudius + '/v1/tracks/' + req.params.id + '/stream?app_name=DSP_ELIAS';
    const audioRes = await fetch(streamUrl);

    if (!audioRes.ok) throw new Error('Audio no disponible');

    if (audioRes.headers.get('content-length')) {
      res.setHeader('Content-Length', audioRes.headers.get('content-length'));
    }
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const { Readable } = require('stream');
    Readable.fromWeb(audioRes.body).pipe(res);
  } catch (e) {
    if (!res.headersSent) res.status(500).send(e.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Servidor DSP Audius Directo activo en ' + PORT));
