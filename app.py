import os
from flask import Flask, redirect, jsonify
from flask_cors import CORS
import yt_dlp

aplicación = Flask(__name__)
CORS(aplicación)

# Definimos la ruta de las cookies correctamente
COOKIES_PATH = os.path.join(os.path.dirname(__file__), 'cookies.txt')

@aplicación.route('/stream/<video_id>')
def stream(video_id):
    try:
        s = chr(47)
        url = 'https://youtube.com' + s + 'watch?v=' + video_id
        
        # Parámetros de yt-dlp en INGLÉS (obligatorio)
        ydl_opts = {
            'format': 'bestaudio/best',
            'quiet': True,
            'no_warnings': True,
            'cookiefile': COOKIES_PATH, 
            'extractor_args': {
                'youtube': {'player_client': ['android', 'ios']}
            }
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
    # Flask espera 'port', no 'puerto'
    puerto = int(os.environ.get('PORT', 3000))
    aplicación.run(host='0.0.0.0', port=puerto)
