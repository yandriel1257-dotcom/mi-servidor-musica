const express = require('express');
const cors = require('cors');
const { Innertube } = require('youtubei.js');

const app = express();
app.use(cors());

let yt;
(async () => {
  yt = await Innertube.create({ client_type: 'ANDROID' });
})();

app.get('/buscar', async (req, res) => {
  try {
    const q = req.query.q;
    if (!q) return res.json([]);
    const search = await yt.music.search(q, { type: 'song' });
    const canciones = search.results.map(item => ({
      id: item.id,
      titulo: item.title,
      artista: item.artists ? item.artists.map(a => a.name).join(', ') : 'Artista',
      portada: item.thumbnails ? item.thumbnails[0].url : '',
      duracion: item.duration ? item.duration.text : ''
    }));
    res.json(canciones);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 1. Tu app pide /audio/ID -> le entregamos el link de nuestro propio puente /stream/ID
app.get('/audio/:id', (req, res) => {
  const host = req.get('host');
  res.json({ url: `https://${host}/stream/${req.params.id}` });
});

// 2. El puente descarga y transmite el audio limpio sin bloqueo de YouTube
app.get('/stream/:id', async (req, res) => {
  try {
    const stream = await yt.download(req.params.id, {
      type: 'audio',
      quality: 'best',
      format: 'mp4'
    });
    res.setHeader('Content-Type', 'audio/mp4');
    res.setHeader('Access-Control-Allow-Origin', '*');
    for await (const chunk of stream) {
      res.write(chunk);
    }
    res.end();
  } catch (e) {
    console.error('Error stream:', e.message);
    if (!res.headersSent) res.status(500).send('Error al transmitir audio');
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Servidor Puente DSP activo en ' + PORT));
