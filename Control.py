import uvicorn
import gspread
import os
import smtplib
import requests
import io
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pypdf import PdfWriter
import webbrowser
from threading import Timer

app = FastAPI()

# --- CONFIGURACIÓN ---
# Ajusta estas rutas según tu carpeta real
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
static_dir = os.path.join(BASE_DIR, "static")
templates_dir = os.path.join(BASE_DIR, "templates")
creds_file = os.path.join(BASE_DIR, "credentials.json")
# Aquí le dices: Busca la variable llamada "REMITENTE_EMAIL"
REMITENTE_EMAIL = os.environ.get("REMITENTE_EMAIL")
# Aquí le dices: Busca la variable llamada "REMITENTE_PASS"
REMITENTE_PASS = os.environ.get("REMITENTE_PASS")

#  TU CORREO (Contraseña de aplicación)
REMITENTE_EMAIL = "correo_electronico"  
REMITENTE_PASS = "contraseña_google_app" 



app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class Notificacion(BaseModel):
    destinatario: str
    nombre_alumno: str
    observaciones: str

class SolicitudUnion(BaseModel):
    nombre_alumno: str
    matricula: str
    links: list[str]

# --- CONEXIÓN SHEETS ---
def obtener_datos_sheets():
    try:
        gc = gspread.service_account(filename=creds_file)
        sh = gc.open("PROCESO DE TITULACION FI UICUI")
        worksheet = sh.worksheet("PROCESO")
        return worksheet.get_all_records()
    except Exception as e:
        print(f"Error Sheets: {e}")
        return []

def convertir_url_drive(url):
    """Convierte links de vista previa a descarga directa."""
    if not url or "drive.google.com" not in url:
        return url
    try:
        if "/view" in url:
            file_id = url.split("/d/")[1].split("/")[0]
        elif "id=" in url:
            file_id = url.split("id=")[1].split("&")[0]
        else:
            return url
        return f"https://drive.google.com/uc?export=download&id={file_id}"
    except:
        return url

# --- ENDPOINTS ---

@app.get("/api/alumnos")
def api_alumnos():
    return obtener_datos_sheets()

@app.post("/api/notificar")
def enviar_notificacion(datos: Notificacion):
    try:
        msg = MIMEMultipart()
        msg['From'] = REMITENTE_EMAIL
        msg['To'] = datos.destinatario
        msg['Subject'] = f"Observaciones Expediente - {datos.nombre_alumno}"
        cuerpo = f"Estimado(a) {datos.nombre_alumno},\n\nSe han encontrado observaciones en tu expediente:\n\n{datos.observaciones}\n\nFavor de corregir."
        msg.attach(MIMEText(cuerpo, 'plain'))

        server = smtplib.SMTP('smtp.gmail.com', 587)
        server.starttls()
        server.login(REMITENTE_EMAIL, REMITENTE_PASS)
        server.sendmail(REMITENTE_EMAIL, datos.destinatario, msg.as_string())
        server.quit()
        return {"mensaje": "Correo enviado."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/unir_pdfs")
def unir_pdfs(datos: SolicitudUnion):
    merger = PdfWriter()
    count = 0
    
    try:
        for link in datos.links:
            url_descarga = convertir_url_drive(link)
            print(f"Descargando: {url_descarga}")
            resp = requests.get(url_descarga)
            
            if resp.status_code == 200:
                archivo_mem = io.BytesIO(resp.content)
                try:
                    merger.append(archivo_mem)
                    count += 1
                except:
                    print(f"Error: El archivo no es un PDF válido o está corrupto: {link}")
            else:
                print(f"Error descargando {link}: Status {resp.status_code}")

        if count == 0:
            raise HTTPException(status_code=400, detail="No se pudieron descargar PDFs válidos.")

        output = io.BytesIO()
        merger.write(output)
        merger.close()
        output.seek(0)
        
        filename = f"Expediente_{datos.matricula}.pdf"
        headers = {'Content-Disposition': f'attachment; filename="{filename}"'}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)

    except Exception as e:
        print(f"Error general: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# --- VISTAS ---
@app.get("/")
def view_dashboard():
    return FileResponse(os.path.join(templates_dir, "dashboard.html"))

@app.get("/checklist")
def view_checklist():
    return FileResponse(os.path.join(templates_dir, "checklist.html"))

app.mount("/static", StaticFiles(directory=static_dir), name="static")

def abrir_navegador():
    # Esto abrirá tu navegador predeterminado automáticamente
    webbrowser.open("http://127.0.0.1:5000")

if __name__ == "__main__":
    Timer(1.5, abrir_navegador).start()
    uvicorn.run(app, host="127.0.0.1", port=5000, log_config=None)