import os
import csv
import io
import json
from urllib.request import urlopen, Request
from urllib.error import URLError, HTTPError

from dotenv import load_dotenv
from flask import Flask, render_template, request, jsonify, send_from_directory

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

# --- Config (variables de entorno, .env local o admin_config.json heredado) ---
def _load_local_config():
    path = os.path.join(BASE_DIR, "admin_config.json")
    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return {}
    return {}

_LOCAL_CFG = _load_local_config()

def _cfg(name, default=""):
    return os.environ.get(name, _LOCAL_CFG.get(name, default))

ADMIN_PASSWORD = _cfg("ADMIN_PASSWORD", "")
# URL del Web App de Google Apps Script que actualiza la planilla
APPS_SCRIPT_URL = _cfg("APPS_SCRIPT_URL", "")
# URL CSV publicada de la planilla (misma que en config.js)
SHEET_CSV_URL = _cfg(
    "SHEET_CSV_URL",
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSENGwzsQEk9hHdd-XLYmRwfoz9GHOwWXtVSy4K3xYpko-t70wqYr75i08nEqeESM5JwA0XU5Ts_XAw/pub?output=csv",
)
# Cloudinary (unsigned upload preset)
CLOUDINARY_CLOUD_NAME = _cfg("CLOUDINARY_CLOUD_NAME", "")
CLOUDINARY_UPLOAD_PRESET = _cfg("CLOUDINARY_UPLOAD_PRESET", "")

app = Flask(__name__, template_folder=os.path.join(BASE_DIR, "templates"))


def fetch_csv_rows():
    """Descarga el CSV y devuelve (headers, rows) donde cada row es un dict."""
    req = Request(SHEET_CSV_URL, headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(req, timeout=20) as resp:
        raw = resp.read().decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(raw))
    headers = [h.strip() for h in (reader.fieldnames or [])]
    rows = []
    for i, row in enumerate(reader, start=2):  # fila 2 = primera fila de datos
        cleaned = {(k or "").strip(): (v or "").strip() for k, v in row.items()}
        # saltar filas totalmente vacias
        if any(cleaned.values()):
            cleaned["_row_index"] = i
            rows.append(cleaned)
    return headers, rows


@app.get("/")
def index():
    return send_from_directory(BASE_DIR, "index.html")


@app.get("/admin")
def admin():
    return render_template(
        "admin.html",
        cloudinary_cloud_name=CLOUDINARY_CLOUD_NAME,
        cloudinary_upload_preset=CLOUDINARY_UPLOAD_PRESET,
    )


@app.get("/api/actividades")
def api_actividades():
    try:
        headers, rows = fetch_csv_rows()
        return jsonify({"ok": True, "headers": headers, "rows": rows})
    except (URLError, HTTPError, TimeoutError, ValueError) as e:
        return jsonify({"ok": False, "error": str(e)}), 502


@app.get("/api/logo")
def api_logo():
    if not APPS_SCRIPT_URL:
        return jsonify({"ok": False, "error": "APPS_SCRIPT_URL no esta configurada en el servidor."}), 500

    try:
        req = Request(APPS_SCRIPT_URL, headers={"User-Agent": "Mozilla/5.0"})
        with urlopen(req, timeout=20) as resp:
            resp_text = resp.read().decode("utf-8")
        try:
            result = json.loads(resp_text)
        except json.JSONDecodeError:
            return jsonify({"ok": False, "error": "Apps Script no devolvio una respuesta JSON valida."}), 502
        if not isinstance(result, dict) or result.get("ok") is not True:
            return jsonify(
                {
                    "ok": False,
                    "error": result.get("error", "No se pudo leer el logo del sitio.")
                    if isinstance(result, dict)
                    else "Respuesta invalida de Apps Script.",
                }
            ), 502
        logo_url = result.get("logo_url", "")
        if not isinstance(logo_url, str):
            return jsonify({"ok": False, "error": "La URL del logo guardada no es valida."}), 502
        hero_background_url = result.get("hero_background_url", "")
        if not isinstance(hero_background_url, str):
            return jsonify({"ok": False, "error": "La URL del fondo principal guardada no es valida."}), 502
        return jsonify({"ok": True, "logo_url": logo_url, "hero_background_url": hero_background_url})
    except HTTPError as e:
        if e.code == 401:
            return jsonify(
                {
                    "ok": False,
                    "error": "Google Apps Script devolvio 401. Verifica los permisos de la implementacion web.",
                }
            ), 502
        return jsonify({"ok": False, "error": f"Error Apps Script ({e.code})."}), 502
    except (URLError, TimeoutError) as e:
        return jsonify({"ok": False, "error": f"No se pudo contactar al Apps Script: {e}"}), 502


@app.post("/api/guardar")
def api_guardar():
    data = request.get_json(silent=True) or {}
    password = data.get("password", "")

    if not ADMIN_PASSWORD or password != ADMIN_PASSWORD:
        return jsonify({"ok": False, "error": "Contrasena incorrecta."}), 401

    if not APPS_SCRIPT_URL:
        return jsonify(
            {
                "ok": False,
                "error": "APPS_SCRIPT_URL no esta configurada en el servidor.",
            }
        ), 500

    payload = {
        "action": data.get("action"),
        "row_index": data.get("row_index"),
        "actividad": data.get("actividad") or {},
        "logo_url": data.get("logo_url", ""),
        "hero_background_url": data.get("hero_background_url", ""),
    }

    # Validacion minima
    act = payload["actividad"]
    if payload["action"] not in ("create", "update", "delete", "set_logo", "set_hero_background"):
        return jsonify({"ok": False, "error": "Accion invalida."}), 400
    if payload["action"] in ("create", "update") and not act.get("actividad"):
        return jsonify({"ok": False, "error": "El nombre de la actividad es obligatorio."}), 400
    if payload["action"] == "set_logo":
        if not isinstance(payload["logo_url"], str):
            return jsonify({"ok": False, "error": "La URL del logo debe ser texto."}), 400
        payload["logo_url"] = payload["logo_url"].strip()
        if payload["logo_url"] and not payload["logo_url"].lower().startswith(("http://", "https://")):
            return jsonify({"ok": False, "error": "La URL del logo debe comenzar con http:// o https://."}), 400
    if payload["action"] == "set_hero_background":
        if not isinstance(payload["hero_background_url"], str):
            return jsonify({"ok": False, "error": "La URL del fondo principal debe ser texto."}), 400
        payload["hero_background_url"] = payload["hero_background_url"].strip()
        if payload["hero_background_url"] and not payload["hero_background_url"].lower().startswith(("http://", "https://")):
            return jsonify({"ok": False, "error": "La URL del fondo principal debe comenzar con http:// o https://."}), 400
    if payload["action"] in ("update", "delete"):
        row_index = payload["row_index"]
        if not isinstance(row_index, int) or isinstance(row_index, bool) or row_index < 2:
            return jsonify({"ok": False, "error": "row_index invalido."}), 400

    try:
        body = json.dumps(payload).encode("utf-8")
        req = Request(
            APPS_SCRIPT_URL,
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urlopen(req, timeout=30) as resp:
            resp_text = resp.read().decode("utf-8")
        # Intentar parsear respuesta del Apps Script
        try:
            resp_json = json.loads(resp_text)
        except json.JSONDecodeError:
            resp_json = {"raw": resp_text}
        if isinstance(resp_json, dict) and resp_json.get("ok") is False:
            return jsonify(
                {
                    "ok": False,
                    "error": resp_json.get("error", "Apps Script rechazo la operacion."),
                }
            ), 502
        return jsonify({"ok": True, "result": resp_json})
    except HTTPError as e:
        detail = e.read().decode("utf-8", errors="replace")
        if e.code == 401:
            return jsonify(
                {
                    "ok": False,
                    "error": (
                        "Google Apps Script devolvio 401. Verifica que APPS_SCRIPT_URL "
                        "sea la URL de la implementacion web (/exec) y que el acceso "
                        "este configurado como Cualquier persona."
                    ),
                }
            ), 502
        return jsonify({"ok": False, "error": f"Error Apps Script ({e.code}): {detail}"}), 502
    except (URLError, TimeoutError) as e:
        return jsonify({"ok": False, "error": f"No se pudo contactar al Apps Script: {e}"}), 502


# Servir archivos estaticos existentes (css, js, config.js, imagenes, etc.)
@app.get("/<path:filename>")
def static_files(filename):
    # Evitar exponer archivos sensibles/config del backend
    blocked = {
        "app.py",
        "admin_config.json",
        "admin_config.example.json",
        "requirements.txt",
        "google-apps-script.gs",
        ".env",
    }
    if filename in blocked or filename.startswith("templates/"):
        return ("Not found", 404)
    return send_from_directory(BASE_DIR, filename)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    print(f"Servidor iniciado en http://localhost:{port}")
    print(f"Admin: http://localhost:{port}/admin")
    app.run(host="0.0.0.0", port=port, debug=debug)
