let todosLosAlumnos = [];

window.onload = async function() {
    console.log("Cargando Dashboard v2..."); // Mensaje para verificar en consola
    try {
        const respuesta = await fetch('/api/alumnos');
        todosLosAlumnos = await respuesta.json();
        renderizarTabla(todosLosAlumnos);
    } catch (error) {
        console.error("Error:", error);
        alert("Error al cargar datos. Revisa la conexión.");
    }
};

// Función para encontrar columnas aunque el nombre varíe un poco en Excel
function obtenerDato(alumno, palabraClave) {
    const key = Object.keys(alumno).find(k => k.toLowerCase().includes(palabraClave.toLowerCase()));
    return key ? alumno[key] : "";
}

function renderizarTabla(datos) {
    const tbody = document.getElementById('cuerpo-tabla');
    const contador = document.getElementById('contador-registros');
    tbody.innerHTML = ''; 

    datos.forEach(alumno => {
        const tr = document.createElement('tr');
        
        // 1. Correo
        const correo = obtenerDato(alumno, "correo"); 
        // 2. Matrícula (A veces es "Matricula" o "No. Cuenta")
        const matricula = alumno['Matricula'] || obtenerDato(alumno, "matricula") || "";
        // 3. Nombre
        const nombre = alumno['Nombre'] || "";
        // 4. Apellido 1
        const ap1 = alumno['Apellido Paterno'] || "";
        // 5. Apellido 2
        const ap2 = alumno['Apellido Materno'] || "";
        // 6. Carrera
        const carrera = obtenerDato(alumno, "carrera");
        // 7. Forma Titulación
        const forma = obtenerDato(alumno, "forma de titulación");

        tr.innerHTML = `
            <td>${correo}</td>
            <td>${matricula}</td>
            <td>${nombre}</td>
            <td>${ap1}</td>
            <td>${ap2}</td>
            <td>${carrera}</td>
            <td>${forma}</td>
        `;
        tbody.appendChild(tr);
    });

    if(contador) contador.innerText = datos.length;
}

function filtrarTabla() {
    const texto = document.getElementById('buscador').value.toLowerCase().trim();
    
    const filtrados = todosLosAlumnos.filter(alumno => {
        // Obtenemos los valores limpios para buscar
        const correo = String(obtenerDato(alumno, "correo")).toLowerCase();
        const matricula = String(alumno['Matricula'] || "").toLowerCase();
        const nombre = String(alumno['Nombre'] || "").toLowerCase();
        const ap1 = String(alumno['Apellido Paterno'] || "").toLowerCase();
        const ap2 = String(alumno['Apellido Materno'] || "").toLowerCase();
        const carrera = String(obtenerDato(alumno, "carrera")).toLowerCase();
        const forma = String(obtenerDato(alumno, "forma de titulación")).toLowerCase();

        // Filtra si el texto aparece en cualquiera de estos campos
        return (
            correo.includes(texto) ||
            matricula.includes(texto) ||
            nombre.includes(texto) ||
            ap1.includes(texto) ||
            ap2.includes(texto) ||
            carrera.includes(texto) ||
            forma.includes(texto)
        );
    });
    
    renderizarTabla(filtrados);
}