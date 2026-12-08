const express = require('express');
const cors = require('cors');
const { Innertube } = require('youtubei.js');

const app = express();
app.use(cors());

let yt;
(async () => {
  yt = await Innertube.create();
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

app.get('/audio/:id', async (req, res) => {
  try {
    const info = await yt.getBasicInfo(req.params.id);
    const format = info.chooseFormat({ type: 'audio', quality: 'best' });
    const url = format.decipher(yt.session.player);
    res.json({ url });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Servidor activo en puerto ' + PORT));
