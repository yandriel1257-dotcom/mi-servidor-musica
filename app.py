import os
from flask import Flask, redirect, jsonify
from flask_cors import CORS
import yt_dlp

app = Flask(__name__)
CORS(app)

COOKIES_PATH = os.path.join(os.path.dirname(__file__), 'cookies.txt')

@app.route('/stream/<video_id>')
def stream(video_id):
    try:
        s = chr(47)
        url = 'https:' + s + s + 'https://youtube.com' + s + 'watch?v=' + video_id
        ydl_opts = {
            'format': 'bestaudio/best',
            'quiet': True,
            'no_warnings': True,
            'cookiefile': COOKIES_PATH,
            'extractor_args': {'youtube': {'player_client': ['android', 'web']}}
        }
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            audio_url = info.get('url')
            if audio_url:
                return redirect(audio_url)
        return jsonify({'error': 'Audio no encontrado'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 3000))
    app.run(host='0.0.0.0', port=port)
