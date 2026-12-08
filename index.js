const express = require('express');
const cors = require('cors');
const { Innertube } = require('youtubei.js');

const app = express();
app.use(cors());

let ytSearch;
async function iniciarYT() {
  if (!ytSearch) ytSearch = await Innertube.create();
}
iniciarYT();

// 1. Buscador real de YouTube (Funciona al 100%)
app.get('/buscar', async (req, res) => {
  try {
    await iniciarYT();
    const q = req.query.q;
    if (!q) return res.json([]);

    const search = await ytSearch.search(q, { type: 'video' });
    const lista = search.results || search.videos || [];

    const canciones = lista
      .filter(item => item.id && item.title)
      .slice(0, 20)
      .map(item => ({
        id: item.id,
        titulo: item.title.toString(),
        artista: item.author ? item.author.name : 'YouTube Music',
        portada: item.thumbnails && item.thumbnails[0] ? item.thumbnails[0].url : '',
        duracion: item.duration ? item.duration.text : ''
      }));

    res.json(canciones);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 2. Entrega la ruta de nuestro puente a tu app DSP ELIAS
app.get('/audio/:id', (req, res) => {
  const host = req.get('host');
  res.json({ url: 'https://' + host + '/stream/' + req.params.id });
});

// 3. Puente limpio usando nodos públicos de Piped (evita el bloqueo de IP de Render)
app.get('/stream/:id', async (req, res) => {
  const id = req.params.id;
  const servidoresPiped = [
    'https://kavin.rocks',
    'https://adminforge.de',
    'https://projectsegfau.lt',
    'https://projectsegfau.lt'
  ];

  for (const srv of servidoresPiped) {
    try {
      const r = await fetch(srv + '/streams/' + id);
      if (!r.ok) continue;
      const data = await r.json();
      const audio = data.audioStreams && data.audioStreams.find(a => a.mimeType && a.mimeType.includes('mp4')) || (data.audioStreams && data.audioStreams[0]);

      if (audio && audio.url) {
        const audioRes = await fetch(audio.url);
        if (!audioRes.ok) continue;

        res.setHeader('Content-Type', audio.mimeType || 'audio/mp4');
        res.setHeader('Access-Control-Allow-Origin', '*');
        const { Readable } = require('stream');
        Readable.fromWeb(audioRes.body).pipe(res);
        return;
      }
    } catch (e) {
      continue;
    }
  }

  if (!res.headersSent) res.status(500).send('No se pudo obtener stream de audio');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Servidor DSP Multi-Puente activo en ' + PORT));
