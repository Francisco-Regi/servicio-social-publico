import gspread
import smtplib
import os
from email.mime.text import MIMEText
from oauth2client.service_account import ServiceAccountCredentials
from PyPDF2 import PdfMerger

# --- CONFIGURACIÓN ---
# Nombre exacto de tu hoja en Google
SHEET_NAME = "PROCESO DE TITULACION FI UICUI" 
SOURCE_DIR = "pdfs_pendientes"
OUTPUT_DIR = "pdfs_finales"

# Asegurar que existan carpetas
os.makedirs(SOURCE_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

class TitulacionModel:
    def __init__(self):
        self.scope = ["https://spreadsheets.google.com/feeds", "https://www.googleapis.com/auth/drive"]
        
    def get_client(self):
        creds = ServiceAccountCredentials.from_json_keyfile_name("credentials.json", self.scope)
        return gspread.authorize(creds)

    def obtener_todos_alumnos(self):
        client = self.get_client()
        # Asumiendo que los datos están en la primera hoja
        sheet = client.open(SHEET_NAME).sheet1
        return sheet.get_all_records()

    def obtener_alumno(self, matricula):
        alumnos = self.obtener_todos_alumnos()
        for al in alumnos:
            if str(al['Matricula']) == str(matricula):
                return al
        return None

    def verificar_archivos_locales(self, matricula):
        """
        Verifica si existen los 18 archivos PDF físicos en la carpeta pdfs_pendientes.
        Retorna una lista con el estado de cada uno.
        """
        # Lista de los 18 documentos basada en tu imagen
        nombres_docs = [
            "1. Acta de Aplazamiento", "2. Acta de Nacimiento", "3. Certificado Licenciatura",
            "4. Certificado Bachillerato", "5. Constancia Autenticación", "6. Solicitud Egresado",
            "7. Autorización Vo.Bo.", "8. Certificado Maestría/Doc", "9. Dictamen Equivalencia",
            "10. Reporte Individual CENEVAL", "11. Oficio Control Escolar", "12. Carta Aceptación Revista",
            "13. Autorización Art 50", "14. Certificado Servicio Social", "15. Autorización Eval. Prof.",
            "16. Formato Datos Interesado", "17. Fotografías", "18. Pago de Derechos"
        ]

        estado_docs = []
        for i, nombre in enumerate(nombres_docs, start=1):
            # Convención de nombre: MATRICULA_NUMERO.pdf (ej: 1060584_2.pdf)
            nombre_archivo = f"{matricula}_{i}.pdf"
            ruta = os.path.join(SOURCE_DIR, nombre_archivo)
            existe = os.path.exists(ruta)
            
            estado_docs.append({
                "id": i,
                "nombre": nombre,
                "archivo": nombre_archivo,
                "existe": existe
            })
        return estado_docs

    def unir_pdfs(self, matricula, nombre_completo):
        """Fusiona los archivos existentes de la matrícula dada."""
        merger = PdfMerger()
        docs = self.verificar_archivos_locales(matricula)
        archivos_encontrados = 0

        for doc in docs:
            ruta = os.path.join(SOURCE_DIR, doc['archivo'])
            if doc['existe']:
                merger.append(ruta)
                archivos_encontrados += 1
        
        if archivos_encontrados == 0:
            raise FileNotFoundError("No se encontraron archivos PDF para fusionar.")

        # Nombre limpio para el archivo final
        nombre_clean = nombre_completo.replace(" ", "_").upper()
        nombre_final = f"{nombre_clean}_{matricula}_EXPEDIENTE.pdf"
        ruta_final = os.path.join(OUTPUT_DIR, nombre_final)

        with open(ruta_final, "wb") as f:
            merger.write(f)
        
        merger.close()
        return ruta_final

    def enviar_correo(self, destinatario, asunto, cuerpo):
        # --- CONFIGURA TU CORREO AQUÍ ---
        remitente = "tu_correo@gmail.com"
        password = "tu_contraseña_de_aplicacion" # Usa App Password de Google
        # --------------------------------

        msg = MIMEText(cuerpo)
        msg['Subject'] = asunto
        msg['From'] = remitente
        msg['To'] = destinatario

        try:
            server = smtplib.SMTP_SSL('smtp.gmail.com', 465)
            server.login(remitente, password)
            server.sendmail(remitente, destinatario, msg.as_string())
            server.quit()
            return True
        except Exception as e:
            print(f"Error enviando correo: {e}")
            return False