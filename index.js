const express = require('express');
const cors = require('cors');
const scdl = require('soundcloud-downloader').default;

const app = express();
app.use(cors());

// 1. Buscador filtrado: SOLO canciones completas (más de 1 minuto)
app.get('/buscar', async (req, res) => {
  try {
    const q = req.query.q;
    if (!q) return res.json([]);

    const resultados = await scdl.search({
      query: q,
      resourceType: 'tracks',
      limit: 40
    });

    const canciones = (resultados.collection || [])
      .filter(track => 
        track.streamable && 
        track.policy !== 'SNIP' && 
        track.policy !== 'BLOCK' &&
        (track.duration || 0) > 60000
      )
      .slice(0, 20)
      .map(track => {
        const totalSeg = Math.floor((track.duration || 0) / 1000);
        const min = Math.floor(totalSeg / 60);
        const seg = String(totalSeg % 60).padStart(2, '0');

        return {
          id: Buffer.from(track.permalink_url).toString('base64url'),
          titulo: track.title,
          artista: track.user ? track.user.username : 'SoundCloud',
          portada: track.artwork_url ? track.artwork_url.replace('-large', '-t500x500') : '',
          duracion: min + ':' + seg
        };
      });

    res.json(canciones);
  } catch (e) {
    console.error('Error buscar SC:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// 2. Entrega la ruta de nuestro puente a tu app DSP ELIAS
app.get('/audio/:id', (req, res) => {
  const host = req.get('host');
  res.json({ url: 'https://' + host + '/stream/' + req.params.id });
});

// 3. Descarga todos los fragmentos de la canción completa y los entrega enteros con Content-Length
app.get('/stream/:id', async (req, res) => {
  try {
    const trackUrl = Buffer.from(req.params.id, 'base64url').toString('utf8');
    const stream = await scdl.download(trackUrl);

    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const audioCompleto = Buffer.concat(chunks);

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', audioCompleto.length);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');

    res.send(audioCompleto);
  } catch (e) {
    console.error('Error general SC:', e.message);
    if (!res.headersSent) res.status(500).send(e.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Servidor SoundCloud Full-Buffer DSP activo en ' + PORT));
