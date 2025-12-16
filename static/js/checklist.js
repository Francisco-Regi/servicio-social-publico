let todosLosAlumnos = [];
let alumnoSeleccionado = null;

const palabrasClave = {
    1: "Acta de Aplazamiento",
    2: "Acta de Nacimiento", 
    3: "Certificado Total",
    4: "Certificado de Bachillerato",
    5: "Constancia de autenticación",
    6: "Solicitud por escrito",
    7: "Autorización por escrito",
    8: "Certificado que ampare",
    9: "Dictamen de equivalencia",
    10: "Reporte Individual",
    11: "Oficio dirigido",
    12: "Carta de aceptación",
    13: "Autorización para continuar",
    14: "Certificado de Servicio Social",
    15: "Autorización de la evaluación",
    16: "Formato de datos",
    17: "fotografías",
    18: "Sobre bolsa"
};

window.onload = async function() {
    try {
        const res = await fetch('/api/alumnos');
        todosLosAlumnos = await res.json();
        llenarDatalist();
        
        // Asignar el detector de cambios a toda la tabla (más seguro)
        const tabla = document.getElementById('tabla-principal');
        tabla.addEventListener('change', function(evento) {
            if (evento.target.type === 'checkbox') {
                manejarCambioCheckbox(evento.target);
            }
        });

        // Asegurar que arranquen deshabilitados
        actualizarBotones();
        
    } catch (e) { console.error(e); }
};

function llenarDatalist() {
    const dl = document.getElementById('lista-nombres');
    dl.innerHTML = '';
    todosLosAlumnos.forEach(a => {
        const op = document.createElement('option');
        op.value = `${a['Nombre']} ${a['Apellido Paterno']} ${a['Apellido Materno']}`;
        dl.appendChild(op);
    });
}

// --- CONTROL DE CHECKBOXES (Uno u otro) ---
function manejarCambioCheckbox(checkbox) {
    // Si marcas uno, desmarca el contrario
    if (checkbox.checked) {
        const [tipo, id] = checkbox.name.split('_'); // ej: tipo="si", id="1"
        const contra = tipo === 'si' ? 'no' : 'si';
        const otroCheckbox = document.querySelector(`input[name="${contra}_${id}"]`);
        if (otroCheckbox) otroCheckbox.checked = false;
    }
    // Después del cambio, recalculamos botones inmediatamente
    actualizarBotones();
}

// --- LÓGICA DEL SEMÁFORO (BOTONES) ---
function actualizarBotones() {
    const btnVerde = document.getElementById('btn-completo');
    const btnRojo = document.getElementById('btn-corregir');

    // 1. Si no hay alumno, todo apagado
    if (!alumnoSeleccionado) {
        btnVerde.disabled = true;
        btnRojo.disabled = true;
        return;
    }

    // Contar cuántos están marcados
    const totalSi = document.querySelectorAll('input[name^="si_"]:checked').length;
    const totalNo = document.querySelectorAll('input[name^="no_"]:checked').length;

    console.log(`Si: ${totalSi}, No: ${totalNo}`); // Para depurar en consola F12

    // 2. Si no se ha marcado NADA, todo apagado
    if (totalSi === 0 && totalNo === 0) {
        btnVerde.disabled = true;
        btnRojo.disabled = true;
        return;
    }

    // 3. PRIORIDAD AL ERROR: Si hay al menos un NO (X)
    if (totalNo > 0) {
        btnVerde.disabled = true;  // Apagar Verde
        btnRojo.disabled = false;  // Prender Rojo
        return;
    }

    // 4. Si hay SI (Palomitas) y CERO NO
    if (totalSi > 0 && totalNo === 0) {
        btnVerde.disabled = false; // Prender Verde
        btnRojo.disabled = true;   // Apagar Rojo
        return;
    }
}

// --- BÚSQUEDA ---
function buscarPorMatricula() {
    const val = document.getElementById('input-matricula').value.trim();
    if(!val) return;
    const al = todosLosAlumnos.find(a => String(a['Matricula']) === val);
    cargarAlumno(al);
}

function buscarPorNombre() {
    const val = document.getElementById('input-nombre').value.trim().toLowerCase();
    if(!val) return;
    const al = todosLosAlumnos.find(a => 
        `${a['Nombre']} ${a['Apellido Paterno']} ${a['Apellido Materno']}`.toLowerCase() === val
    );
    cargarAlumno(al);
}

function cargarAlumno(alumno) {
    const msg = document.getElementById('mensaje-estado');
    // Limpiar formulario
    document.querySelectorAll('input[type="checkbox"]').forEach(c => c.checked = false);
    document.querySelectorAll('textarea').forEach(t => t.value = "");
    
    if (alumno) {
        alumnoSeleccionado = alumno;
        msg.innerText = "✅ Alumno cargado";
        msg.style.color = "green";
        
        document.getElementById('input-nombre').value = `${alumno['Nombre']} ${alumno['Apellido Paterno']} ${alumno['Apellido Materno']}`;
        document.getElementById('input-matricula').value = alumno['Matricula'];
        
        const keyForma = Object.keys(alumno).find(k => k.toLowerCase().includes("forma de titulación"));
        document.getElementById('input-forma').value = alumno[keyForma] || "";

        mostrarLinksInteligente(alumno);
    } else {
        alumnoSeleccionado = null;
        msg.innerText = "❌ No encontrado";
        msg.style.color = "red";
        limpiarLinks();
    }
    // Recalcular botones al cargar (se apagarán porque no hay checks)
    actualizarBotones();
}

function mostrarLinksInteligente(alumno) {
    for (const [id, palabraClave] of Object.entries(palabrasClave)) {
        const celda = document.getElementById(`doc-${id}`);
        if (!celda) continue;
        
        const columnaEncontrada = Object.keys(alumno).find(columna => 
            columna.toLowerCase().includes(palabraClave.toLowerCase()) && 
            String(alumno[columna]).includes("http")
        );

        const link = columnaEncontrada ? alumno[columnaEncontrada] : null;

        if (link) {
            celda.innerHTML = `<a href="${link}" target="_blank" style="color:blue; font-weight:bold; text-decoration:underline;">Ver PDF</a>`;
        } else {
            celda.innerHTML = `<span style="color:#ccc;">Sin archivo</span>`;
        }
    }
}

function limpiarLinks() {
    for(let i=1; i<=18; i++) {
        const c = document.getElementById(`doc-${i}`);
        if(c) c.innerHTML = "";
    }
}

// --- ACCIONES ---

async function accionCompleto() {
    if (!alumnoSeleccionado) return;
    if (!confirm(`¿Unir expediente de ${alumnoSeleccionado['Nombre']}?`)) return;
    
    alert("⏳ Procesando PDFs... Por favor espera.");

    let linksParaUnir = [];
    for (const palabraClave of Object.values(palabrasClave)) {
        const col = Object.keys(alumnoSeleccionado).find(k => 
            k.toLowerCase().includes(palabraClave.toLowerCase()) && 
            String(alumnoSeleccionado[k]).includes("http")
        );
        if (col) linksParaUnir.push(alumnoSeleccionado[col]);
    }

    if (linksParaUnir.length === 0) return alert("❌ No se encontraron archivos para unir.");

    try {
        const res = await fetch('/api/unir_pdfs', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                nombre_alumno: alumnoSeleccionado['Nombre'],
                matricula: String(alumnoSeleccionado['Matricula']),
                links: linksParaUnir
            })
        });

        if (res.ok) {
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Expediente_${alumnoSeleccionado['Matricula']}.pdf`;
            document.body.appendChild(a);
            a.click();
            alert("✅ ¡Expediente descargado!");
        } else {
            alert("❌ Error al unir PDFs.");
        }
    } catch (e) { alert("Error de conexión."); }
}

async function accionCorregir() {
    if (!alumnoSeleccionado) return;
    
    let obs = "";
    for (let i=1; i<=18; i++) {
        const txt = document.getElementById(`obs-${i}`);
        const chkNo = document.querySelector(`input[name="no_${i}"]`);
        
        if ((txt && txt.value.trim()) || (chkNo && chkNo.checked)) {
            const docNombre = palabrasClave[i] || `Documento ${i}`;
            const detalle = txt.value.trim() || "Documento incorrecto";
            obs += `- ${docNombre}: ${detalle}\n`;
        }
    }

    if (!obs) return alert("Error: Debes marcar 'No' o escribir observaciones.");

    if (!confirm("¿Enviar correo de notificación?")) return;

    const keyCorreo = Object.keys(alumnoSeleccionado).find(k => k.toLowerCase().includes("correo"));
    const email = alumnoSeleccionado[keyCorreo];

    if (!email) return alert("El alumno no tiene correo registrado.");

    try {
        const res = await fetch('/api/notificar', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                destinatario: email,
                nombre_alumno: alumnoSeleccionado['Nombre'],
                observaciones: obs
            })
        });
        if (res.ok) alert("✅ Correo enviado.");
        else alert("❌ Error enviando correo.");
    } catch (e) { alert("Error conexión."); }
} 

// --- ACCIÓN: BOTÓN VERDE (COMPLETO) ---
async function accionCompleto() {
    if (!alumnoSeleccionado) return;

    // Verificar si el botón está habilitado visualmente
    const btnVerde = document.getElementById('btn-completo');
    if (btnVerde.disabled) return alert("❌ No puedes completar si hay errores marcados o no has seleccionado un alumno.");

    if (!confirm(`¿Confirmar que el expediente de ${alumnoSeleccionado['Nombre']} está COMPLETO?\n\nEsto intentará enviar un correo de éxito y luego unirá los PDFs.`)) return;

    alert("⏳ Procesando... Intentando enviar correo...");

    // PASO 1: ENVIAR CORREO DE ÉXITO
    let correoEnviado = false;
    const keyCorreo = Object.keys(alumnoSeleccionado).find(k => k.toLowerCase().includes("correo"));
    const email = alumnoSeleccionado[keyCorreo];

    if (email) {
        try {
            const mensajeExito = "¡Felicidades! Hemos revisado tu documentación y tu expediente ha sido validado correctamente. El proceso de titulación continúa.";
            
            const respuestaCorreo = await fetch('/api/notificar', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    destinatario: email,
                    nombre_alumno: alumnoSeleccionado['Nombre'],
                    observaciones: mensajeExito
                })
            });

            if (respuestaCorreo.ok) {
                console.log("Correo enviado exitosamente.");
                correoEnviado = true;
            } else {
                // AQUÍ ATRAPAMOS EL ERROR DE CREDENCIALES
                const errorData = await respuestaCorreo.json();
                const continuar = confirm(`⚠️ ALERTA DE CORREO:\nNo se pudo enviar el correo al alumno.\nError: ${errorData.detail}\n\n¿Quieres descargar el PDF de todos modos?`);
                if (!continuar) return; // Si dice que no, detenemos todo
            }
        } catch (e) {
            console.error(e);
            if(!confirm("⚠️ Hubo un error de conexión al intentar enviar el correo.\n¿Deseas generar el PDF de todos modos?")) return;
        }
    } else {
        if(!confirm("⚠️ Este alumno NO tiene correo registrado.\n¿Generar PDF de todos modos?")) return;
    }

    // PASO 2: UNIR Y DESCARGAR PDFS
    // (Solo llegamos aquí si el correo se envió O si el usuario decidió continuar pese al error)
    alert("⏳ Generando PDF unido...");

    let linksParaUnir = [];
    // Recolectar links
    for (const palabraClave of Object.values(palabrasClave)) {
        const col = Object.keys(alumnoSeleccionado).find(k => 
            k.toLowerCase().includes(palabraClave.toLowerCase()) && 
            String(alumnoSeleccionado[k]).includes("http")
        );
        if (col) linksParaUnir.push(alumnoSeleccionado[col]);
    }

    if (linksParaUnir.length === 0) {
        alert("❌ No se encontraron archivos (links) en el Excel para unir.");
        return;
    }

    try {
        const res = await fetch('/api/unir_pdfs', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                nombre_alumno: alumnoSeleccionado['Nombre'],
                matricula: String(alumnoSeleccionado['Matricula']),
                links: linksParaUnir
            })
        });

        if (res.ok) {
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Expediente_${alumnoSeleccionado['Matricula']}_COMPLETO.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            
            let mensajeFinal = "✅ ¡PDF Generado y Descargado!";
            if(correoEnviado) mensajeFinal += "\n✅ Correo de notificación enviado.";
            else mensajeFinal += "\n⚠️ El correo NO se envió (revisa credenciales).";
            
            alert(mensajeFinal);
        } else {
            const errorData = await res.json();
            alert("❌ Error al unir PDFs: " + (errorData.detail || "Error desconocido"));
        }
    } catch (e) { 
        console.error(e);
        alert("Error de conexión al unir los archivos."); 
    }
}