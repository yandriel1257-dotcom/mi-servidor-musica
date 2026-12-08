const express = require('express');
const cors = require('cors');
const { Innertube } = require('youtubei.js');
const youtubedl = require('yt-dlp-exec');

const app = express();
app.use(cors());

let ytSearch;
async function iniciarYT() {
  if (!ytSearch) ytSearch = await Innertube.create();
}
iniciarYT();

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

app.get('/audio/:id', (req, res) => {
  const host = req.get('host');
  res.json({ url: 'https://' + host + '/stream/' + req.params.id });
});

app.get('/stream/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const url = ['https:/', 'youtu.be', id].join('/');

    // Saca el enlace directo de audio usando el cliente Android (sin bloqueo de bot)
    const audioDirecto = await youtubedl(url, {
      getUrl: true,
      format: 'bestaudio[ext=m4a]/bestaudio',
      extractorArgs: 'youtube:player_client=android',
      noCheckCertificates: true,
      noWarnings: true
    });

    const enlaceLimpio = audioDirecto.toString().trim().split('\n')[0];
    const audioRes = await fetch(enlaceLimpio);

    if (!audioRes.ok) throw new Error('Error descarga: ' + audioRes.status);

    if (audioRes.headers.get('content-length')) {
      res.setHeader('Content-Length', audioRes.headers.get('content-length'));
    }
    res.setHeader('Content-Type', 'audio/mp4');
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
app.listen(PORT, () => console.log('Servidor DSP Android-ytdlp activo en ' + PORT));
