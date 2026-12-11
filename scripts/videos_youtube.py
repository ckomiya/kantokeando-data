"""Lista los videos de los canales de YouTube y genera web/src/data/videos.json.

Uso: python scripts/videos_youtube.py

- Usa yt-dlp (sin clave ni cuenta). Lista cada canal y, solo para los videos que aún no
  están en el JSON, consulta la fecha exacta (los ya conocidos conservan la que tenían).
- El JSON es determinista (sin fecha de generación) y se commitea; el build de Astro no
  necesita Python ni red.
- Tolerante a fallos: si un canal no responde, conserva sus videos anteriores y avisa;
  si no se logra nada, no toca el archivo.
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

import yt_dlp

DESTINO = Path(__file__).resolve().parent.parent / "web" / "src" / "data" / "videos.json"

# (handle del canal, nombre que se muestra). El orden es el de aparición en la web.
CANALES = [
    ("aikokai-perugateball303", "Aikokai - Perú Gateball"),
    ("breciasalcedo", "Gateball Perú"),
    ("AsociaciónPerúGateball", "Asociación Perú Gateball"),
]


def listar_canal(handle: str) -> list[dict]:
    opciones = {
        "quiet": True,
        "no_warnings": True,
        "extract_flat": True,
        "extractor_args": {"youtubetab": {"approximate_date": [""]}},
    }
    with yt_dlp.YoutubeDL(opciones) as ydl:
        info = ydl.extract_info(f"https://www.youtube.com/@{quote(handle)}/videos", download=False)
    return [e for e in (info.get("entries") or []) if e and e.get("id")]


def fecha_exacta(id_video: str) -> str | None:
    opciones = {"quiet": True, "no_warnings": True, "skip_download": True}
    try:
        with yt_dlp.YoutubeDL(opciones) as ydl:
            info = ydl.extract_info(f"https://www.youtube.com/watch?v={id_video}", download=False)
        f = info.get("upload_date")  # YYYYMMDD
        return f"{f[:4]}-{f[4:6]}-{f[6:]}" if f else None
    except Exception as e:  # noqa: BLE001
        print(f"AVISO: no se pudo leer la fecha de {id_video}: {e}")
        return None


def fecha_aproximada(entrada: dict) -> str | None:
    ts = entrada.get("timestamp")
    if not ts:
        return None
    return datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%d")


def main() -> int:
    previos = {}
    if DESTINO.exists():
        for v in json.loads(DESTINO.read_text(encoding="utf-8")):
            previos[v["id"]] = v

    resultado: dict[str, dict] = {}
    for handle, nombre in CANALES:
        try:
            entradas = listar_canal(handle)
        except Exception as e:  # noqa: BLE001
            print(f"AVISO: falló el canal {nombre}: {e}; se conservan sus videos anteriores.")
            for v in previos.values():
                if v["canal"] == nombre:
                    resultado[v["id"]] = v
            continue
        print(f"{nombre}: {len(entradas)} videos")
        nuevos = [e for e in entradas if e["id"] not in previos]
        with ThreadPoolExecutor(max_workers=4) as pool:
            fechas = list(pool.map(lambda e: fecha_exacta(e["id"]), nuevos))
        exactas = {e["id"]: f for e, f in zip(nuevos, fechas)}
        for e in entradas:
            id_video = e["id"]
            if id_video in previos:
                v = dict(previos[id_video])
                v["titulo"] = (e.get("title") or v["titulo"]).strip()
                v["canal"] = nombre
            else:
                fecha = exactas.get(id_video) or fecha_aproximada(e)
                if not fecha:
                    print(f"AVISO: sin fecha para {id_video}; se omite.")
                    continue
                v = {"id": id_video, "titulo": (e.get("title") or "").strip(),
                     "fecha": fecha, "canal": nombre}
            resultado[id_video] = v

    if not resultado:
        print("ERROR: no se obtuvo ningún video; no se modificó el archivo.")
        return 1

    orden_canal = {n: i for i, (_, n) in enumerate(CANALES)}
    videos = sorted(resultado.values(),
                    key=lambda v: (v["fecha"], orden_canal.get(v["canal"], 9), v["id"]),
                    reverse=True)
    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    DESTINO.write_text(json.dumps(videos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(videos)} videos en {DESTINO}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
