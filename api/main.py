import math
import os
import tempfile
from fastapi import FastAPI, Form, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydub import AudioSegment
import yt_dlp

app = FastAPI()

# Configurar carpetas de frontend
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")


def aplicar_efecto_8d(
    ruta_audio: str, rotation_speed_hz: float = 0.1, chunk_ms: int = 50
):
    """Procesa el audio descargado para aplicarle panning circular."""
    audio = AudioSegment.from_file(ruta_audio)

    if audio.channels == 1:
        audio = audio.set_channels(2)

    total_chunks = len(audio) // chunk_ms
    processed_audio = AudioSegment.empty()

    for i in range(total_chunks):
        start_time = i * chunk_ms
        chunk = audio[start_time : start_time + chunk_ms]
        t = start_time / 1000.0
        pan_position = math.sin(2 * math.pi * rotation_speed_hz * t)
        processed_audio += chunk.pan(pan_position)

    processed_audio.export(ruta_audio, format="mp3", bitrate="320k")


@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/api/download")
async def descargar_audio(url: str = Form(...), hacer_8d: bool = Form(False)):
    try:
        # Usamos una carpeta temporal del sistema
        temp_dir = tempfile.mkdtemp()
        out_tmpl = os.path.join(temp_dir, "%(title)s.%(ext)s")

        ydl_opts = {
            "format": "bestaudio/best",
            "postprocessors": [
                {
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": "mp3",
                    "preferredquality": "320",
                }
            ],
            "outtmpl": out_tmpl,
            "quiet": True,
        }

        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
            titulo_limpio = ydl.prepare_filename(info)
            archivo_mp3 = os.path.splitext(titulo_limpio)[0] + ".mp3"

        if hacer_8d and os.path.exists(archivo_mp3):
            aplicar_efecto_8d(archivo_mp3)

        nombre_descarga = os.path.basename(archivo_mp3)

        return FileResponse(
            path=archivo_mp3,
            filename=nombre_descarga,
            media_type="audio/mpeg",
        )

    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error procesando audio: {str(e)}"
        )