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

// 1. Buscador completo con TODAS las canciones de YouTube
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

// 2. Entrega la ruta de nuestro puente a DSP ELIAS
app.get('/audio/:id', (req, res) => {
  const host = req.get('host');
  res.json({ url: 'https://' + host + '/stream/' + req.params.id });
});

// 3. Puente sin bloqueo: lee el título vía oEmbed (100% libre) y trae el MP3 completo
app.get('/stream/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const ytUrl = ['https:/', 'https://youtube.com', 'watch?v=' + id].join('/');
    const oembedUrl = ['https:/', 'https://youtube.com', 'oembed?format=json&url='].join('/') + encodeURIComponent(ytUrl);

    const metaRes = await fetch(oembedUrl);
    if (!metaRes.ok) throw new Error('No se pudo leer el título');
    const meta = await metaRes.json();

    // Limpia paréntesis como (Video Oficial) para encontrar la canción exacta
    const tituloLimpio = meta.title.replace(/\(.*?\)|\[.*?\]|\|/g, ' ').replace(/\s+/g, ' ').trim();

    const hostAudius = ['discoveryprovider', 'audius', 'co'].join('.');
    const searchUrl = 'https://' + hostAudius + '/v1/tracks/search?query=' + encodeURIComponent(tituloLimpio) + '&app_name=DSP_ELIAS';

    const r = await fetch(searchUrl);
    const json = await r.json();
    const track = json.data && json.data[0];

    if (!track) {
      return res.status(404).send('Pista no encontrada: ' + tituloLimpio);
    }

    const streamUrl = 'https://' + hostAudius + '/v1/tracks/' + track.id + '/stream?app_name=DSP_ELIAS';
    const audioRes = await fetch(streamUrl);

    if (audioRes.headers.get('content-length')) {
      res.setHeader('Content-Length', audioRes.headers.get('content-length'));
    }
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const { Readable } = require('stream');
    Readable.fromWeb(audioRes.body).pipe(res);
  } catch (e) {
    console.error('Error stream:', e.message);
    if (!res.headersSent) res.status(500).send(e.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Servidor DSP Híbrido activo en ' + PORT));
