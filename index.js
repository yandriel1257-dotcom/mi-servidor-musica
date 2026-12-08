const express = require('express');
const cors = require('cors');
const { Innertube } = require('youtubei.js');

const app = express();
app.use(cors());

const NEW_API = ['https:/', '/yt-music-api-', '766k.', 'onrender.com'].join('');

let ytSearch;
async function iniciarYT() {
  if (!ytSearch) ytSearch = await Innertube.create();
}
iniciarYT();

// 1. Buscador completo con TODAS las canciones reales de YouTube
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

// 2. Conecta tu app DSP ELIAS directamente a la ruta /stream/ de tu nuevo servidor
app.get('/audio/:id', (req, res) => {
  res.json({ url: NEW_API + '/stream/' + req.params.id });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Puente DSP conectado a yt-music-api en ' + PORT));
