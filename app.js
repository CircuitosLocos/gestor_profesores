const API_URL = "http://127.0.0.1:5000";
let grupoActualId = null;

// ============== NAVEGACIÓN ==============

function irA(pagina) {
  // Ocultar todas las páginas
  document
    .querySelectorAll(".pagina")
    .forEach((p) => p.classList.remove("activa"));

  // Mostrar la página seleccionada
  document.getElementById(`pagina-${pagina}`).classList.add("activa");

  // Cargar datos según la página
  if (pagina === "grupos") {
    cargarGrupos();
  } else if (pagina === "asistencia") {
    cargarGruposParaAsistencia();
  } else if (pagina === "promedios") {
    cargarGruposParaPromedios();
  } else if (pagina === "buscar") {
    document.getElementById("input-buscar-alumno").value = "";
    document.getElementById("resultado-busqueda").style.display = "none";
  }
}

function volverPrincipal() {
  document
    .querySelectorAll(".pagina")
    .forEach((p) => p.classList.remove("activa"));
  document.getElementById("pagina-principal").classList.add("activa");
}

// ============== MENSAJES ==============

function mostrarMensaje(texto, tipo = "info") {
  const toast = document.getElementById("mensaje-toast");
  toast.textContent = texto;
  toast.className = `toast ${tipo}`;
  toast.classList.add("mostrar");

  setTimeout(() => {
    toast.classList.remove("mostrar");
  }, 3000);
}

// ============== GRUPOS ==============

async function cargarGrupos() {
  try {
    const resp = await fetch(`${API_URL}/api/grupos`);
    const grupos = await resp.json();

    const container = document.getElementById("lista-grupos");

    if (grupos.length === 0) {
      container.innerHTML = '<p class="texto-vacio">No hay grupos creados</p>';
      return;
    }

    container.innerHTML = grupos
      .map(
        (g) => `
            <div class="grupo-item">
                <div class="grupo-info">
                    <h4>${g.nombre}</h4>
                    <p>📅 Periodo: ${g.periodo}</p>
                    <p>📝 ${g.num_parciales} parciales</p>
                    <p>👥 ${g.total_alumnos} estudiantes</p>
                </div>
                <div class="grupo-acciones">
                    <button class="btn-secondary" onclick="abrirModalAlumnos(${g.id}, '${g.nombre}')">
                        👥 Ver Alumnos
                    </button>
                    <button class="btn-danger" onclick="eliminarGrupo(${g.id})">
                        🗑️ Eliminar
                    </button>
                </div>
            </div>
        `
      )
      .join("");
  } catch (err) {
    console.error("Error cargando grupos:", err);
    mostrarMensaje("Error al cargar grupos", "error");
  }
}

async function crearGrupo(event) {
  event.preventDefault();

  const nombre = document.getElementById("input-nombre-grupo").value.trim();
  const numParciales = parseInt(
    document.getElementById("input-num-parciales").value
  );

  if (!nombre) {
    mostrarMensaje("Ingresa el nombre del grupo", "error");
    return;
  }

  try {
    const resp = await fetch(`${API_URL}/api/grupos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, num_parciales: numParciales }),
    });

    if (resp.ok) {
      mostrarMensaje("✅ Grupo creado exitosamente", "exito");
      document.getElementById("form-crear-grupo").reset();
      document.getElementById("input-num-parciales").value = 3;
      cargarGrupos();
    } else {
      const error = await resp.json();
      mostrarMensaje("Error: " + error.error, "error");
    }
  } catch (err) {
    console.error("Error creando grupo:", err);
    mostrarMensaje("Error al crear grupo", "error");
  }
}

async function eliminarGrupo(id) {
  if (
    !confirm(
      "¿Estás seguro de eliminar este grupo? Se eliminarán todos los estudiantes, asistencias y calificaciones asociadas."
    )
  ) {
    return;
  }

  try {
    const resp = await fetch(`${API_URL}/api/grupos/${id}`, {
      method: "DELETE",
    });

    if (resp.ok) {
      mostrarMensaje("✅ Grupo eliminado", "exito");
      cargarGrupos();
    } else {
      mostrarMensaje("Error al eliminar grupo", "error");
    }
  } catch (err) {
    console.error("Error eliminando grupo:", err);
    mostrarMensaje("Error al eliminar grupo", "error");
  }
}

// ============== MODAL ALUMNOS ==============

function abrirModalAlumnos(grupoId, grupoNombre) {
  grupoActualId = grupoId;
  document.getElementById(
    "info-grupo-actual"
  ).textContent = `Grupo: ${grupoNombre}`;
  document.getElementById("modal-alumnos").classList.add("activo");
  cargarAlumnosModal(grupoId);
}

function cerrarModalAlumnos() {
  document.getElementById("modal-alumnos").classList.remove("activo");
  grupoActualId = null;
  document.getElementById("form-agregar-alumno").reset();
}

async function cargarAlumnosModal(grupoId) {
  try {
    const resp = await fetch(`${API_URL}/api/grupos/${grupoId}/alumnos`);
    const alumnos = await resp.json();

    const container = document.getElementById("lista-alumnos-modal");
    document.getElementById("total-alumnos").textContent = alumnos.length;

    if (alumnos.length === 0) {
      container.innerHTML =
        '<p class="texto-vacio">No hay estudiantes en este grupo</p>';
      return;
    }

    container.innerHTML = alumnos
      .map(
        (a) => `
            <div class="alumno-item">
                <div class="alumno-info">
                    <p><strong>${a.nombre}</strong></p>
                    <p class="numero-control">${a.numero_control}</p>
                </div>
                <button class="btn-danger" onclick="eliminarAlumno(${a.id})">🗑️</button>
            </div>
        `
      )
      .join("");
  } catch (err) {
    console.error("Error cargando alumnos:", err);
    mostrarMensaje("Error al cargar alumnos", "error");
  }
}

async function agregarAlumno(event) {
  event.preventDefault();

  if (!grupoActualId) {
    mostrarMensaje("Error: No hay grupo seleccionado", "error");
    return;
  }

  const nombre = document.getElementById("input-nombre-alumno").value.trim();
  let numeroControl = document
    .getElementById("input-numero-control")
    .value.trim()
    .toUpperCase();

  // Validar formato
  if (!numeroControl.match(/^IS\d{8}$/)) {
    mostrarMensaje(
      "Formato inválido. Debe ser IS seguido de 8 dígitos (ej: IS12345678)",
      "error"
    );
    return;
  }

  try {
    const resp = await fetch(`${API_URL}/api/grupos/${grupoActualId}/alumnos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, numero_control: numeroControl }),
    });

    if (resp.ok) {
      mostrarMensaje("✅ Estudiante agregado", "exito");
      document.getElementById("form-agregar-alumno").reset();
      cargarAlumnosModal(grupoActualId);
      cargarGrupos(); // Actualizar contador
    } else {
      const error = await resp.json();
      mostrarMensaje("Error: " + error.error, "error");
    }
  } catch (err) {
    console.error("Error agregando alumno:", err);
    mostrarMensaje("Error al agregar estudiante", "error");
  }
}

async function eliminarAlumno(id) {
  if (!confirm("¿Eliminar este estudiante?")) return;

  try {
    const resp = await fetch(`${API_URL}/api/alumnos/${id}`, {
      method: "DELETE",
    });

    if (resp.ok) {
      mostrarMensaje("✅ Estudiante eliminado", "exito");
      cargarAlumnosModal(grupoActualId);
      cargarGrupos();
    } else {
      mostrarMensaje("Error al eliminar estudiante", "error");
    }
  } catch (err) {
    console.error("Error eliminando alumno:", err);
    mostrarMensaje("Error al eliminar estudiante", "error");
  }
}

// ============== ASISTENCIA ==============

async function cargarGruposParaAsistencia() {
  try {
    const resp = await fetch(`${API_URL}/api/grupos`);
    const grupos = await resp.json();

    const select = document.getElementById("select-grupo-asistencia");
    select.innerHTML = '<option value="">-- Selecciona un grupo --</option>';

    grupos.forEach((g) => {
      const option = document.createElement("option");
      option.value = g.id;
      option.textContent = `${g.nombre} (${g.total_alumnos} alumnos)`;
      select.appendChild(option);
    });
  } catch (err) {
    console.error("Error cargando grupos:", err);
    mostrarMensaje("Error al cargar grupos", "error");
  }
}

async function cargarAlumnosAsistencia() {
  const grupoId = document.getElementById("select-grupo-asistencia").value;

  if (!grupoId) {
    document.getElementById("contenedor-lista-asistencia").style.display =
      "none";
    return;
  }

  grupoActualId = grupoId;

  // Mostrar selector de fecha
  document.getElementById("form-fecha-container").style.display = "block";
  const inputFecha = document.getElementById("input-fecha-asistencia");
  if (!inputFecha.value) {
    inputFecha.value = new Date().toISOString().split("T")[0];
  }

  try {
    const resp = await fetch(`${API_URL}/api/grupos/${grupoId}/alumnos`);
    const alumnos = await resp.json();

    const container = document.getElementById("lista-asistencia");

    if (alumnos.length === 0) {
      container.innerHTML =
        '<p class="texto-vacio">No hay estudiantes en este grupo</p>';
      document.getElementById("contenedor-lista-asistencia").style.display =
        "block";
      return;
    }

    container.innerHTML = alumnos
      .map(
        (a) => `
            <div class="asistencia-item" data-alumno-id="${a.id}">
                <div class="asistencia-nombre">${a.nombre}</div>
                <div class="asistencia-controles">
                    <button class="btn-asistencia presente activo" 
                            onclick="marcarAsistencia(${a.id}, 'Presente', this)">
                        ✓ Presente
                    </button>
                    <button class="btn-asistencia ausente" 
                            onclick="marcarAsistencia(${a.id}, 'Ausente', this)">
                        ✗ Ausente
                    </button>
                    <button class="btn-asistencia retardo" 
                            onclick="marcarAsistencia(${a.id}, 'Retardo', this)">
                        🕐 Retardo
                    </button>
                    <button class="btn-asistencia justificado" 
                            onclick="marcarAsistencia(${a.id}, 'Justificado', this)">
                        📄 Justificado
                    </button>
                    <button class="btn-primary" style="padding: 6px 12px; font-size: 0.85em; margin-left: 10px;"
                            onclick="guardarAsistenciaIndividual(${a.id})">
                        💾 Guardar
                    </button>
                </div>
            </div>
        `
      )
      .join("");

    document.getElementById("contenedor-lista-asistencia").style.display =
      "block";

    // Cargar resumen
    cargarResumenAsistencias(grupoId);

    // Auto-marcar como Presente por defecto
    setTimeout(() => {
      document.querySelectorAll(".btn-asistencia.presente").forEach((btn) => {
        btn.classList.add("activo");
      });
    }, 100);
  } catch (err) {
    console.error("Error cargando alumnos:", err);
    mostrarMensaje("Error al cargar alumnos", "error");
  }
}

function marcarAsistencia(alumnoId, estado, boton) {
  // Remover activo de todos los botones del alumno
  const padre = boton.parentElement;
  padre
    .querySelectorAll(".btn-asistencia")
    .forEach((b) => b.classList.remove("activo"));

  // Marcar el botón seleccionado
  boton.classList.add("activo");
}

async function guardarAsistenciaIndividual(alumnoId) {
  const fecha = document.getElementById("input-fecha-asistencia").value;

  if (!fecha) {
    mostrarMensaje("Selecciona una fecha", "error");
    return;
  }

  if (!grupoActualId) {
    mostrarMensaje("Selecciona un grupo", "error");
    return;
  }

  // Buscar el item del alumno
  const item = document.querySelector(`[data-alumno-id="${alumnoId}"]`);
  const botonActivo = item.querySelector(".btn-asistencia.activo");

  if (!botonActivo) {
    mostrarMensaje("Selecciona un estado de asistencia", "error");
    return;
  }

  // Determinar el estado según el botón activo
  const estado = botonActivo.textContent.includes("Presente")
    ? "Presente"
    : botonActivo.textContent.includes("Ausente")
    ? "Ausente"
    : botonActivo.textContent.includes("Retardo")
    ? "Retardo"
    : "Justificado";

  try {
    const resp = await fetch(
      `${API_URL}/api/grupos/${grupoActualId}/asistencia`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fecha,
          asistencias: [{ alumno_id: alumnoId, estado }],
        }),
      }
    );

    if (resp.ok) {
      mostrarMensaje(`✅ Asistencia guardada`, "exito");
      cargarResumenAsistencias(grupoActualId);
    } else {
      const error = await resp.json();
      mostrarMensaje("Error: " + error.error, "error");
    }
  } catch (err) {
    console.error("Error guardando asistencia:", err);
    mostrarMensaje("Error al guardar asistencia", "error");
  }
}

async function cargarResumenAsistencias(grupoId) {
  try {
    const resp = await fetch(
      `${API_URL}/api/grupos/${grupoId}/asistencia/resumen`
    );
    const resumen = await resp.json();

    const container = document.getElementById("resumen-asistencias");

    if (resumen.length === 0) {
      container.innerHTML =
        '<p class="texto-vacio">No hay asistencias registradas</p>';
      return;
    }

    container.innerHTML = resumen
      .map(
        (r) => `
            <div class="resumen-item">
                <div class="resumen-nombre">${r.nombre}</div>
                <div class="resumen-stats">
                    <div><span>Presentes:</span> <strong>${r.presentes}</strong></div>
                    <div><span>Ausentes:</span> <strong>${r.ausentes}</strong></div>
                    <div><span>Retardos:</span> <strong>${r.retardos}</strong></div>
                    <div><span>Justificados:</span> <strong>${r.justificados}</strong></div>
                </div>
                <div class="barra-porcentaje">
                    <div class="barra-fill" style="width: ${r.porcentaje}%"></div>
                </div>
                <small>Asistencia: ${r.porcentaje}%</small>
            </div>
        `
      )
      .join("");
  } catch (err) {
    console.error("Error cargando resumen:", err);
  }
}

// ============== CALIFICACIONES ==============

async function cargarGruposParaPromedios() {
  try {
    const resp = await fetch(`${API_URL}/api/grupos`);
    const grupos = await resp.json();

    const select = document.getElementById("select-grupo-promedios");
    select.innerHTML = '<option value="">-- Selecciona un grupo --</option>';

    grupos.forEach((g) => {
      const option = document.createElement("option");
      option.value = g.id;
      option.dataset.numParciales = g.num_parciales;
      option.textContent = `${g.nombre} (${g.num_parciales} parciales)`;
      select.appendChild(option);
    });
  } catch (err) {
    console.error("Error cargando grupos:", err);
    mostrarMensaje("Error al cargar grupos", "error");
  }
}

async function cargarCalificaciones() {
  const select = document.getElementById("select-grupo-promedios");
  const grupoId = select.value;

  if (!grupoId) {
    document.getElementById("contenedor-tabla-calificaciones").style.display =
      "none";
    return;
  }

  grupoActualId = grupoId;
  const numParciales = parseInt(select.selectedOptions[0].dataset.numParciales);

  try {
    const resp = await fetch(`${API_URL}/api/grupos/${grupoId}/calificaciones`);
    const calificaciones = await resp.json();

    if (calificaciones.length === 0) {
      document.getElementById("tabla-calificaciones-container").innerHTML =
        '<p class="texto-vacio">No hay estudiantes en este grupo</p>';
      document.getElementById("contenedor-tabla-calificaciones").style.display =
        "block";
      return;
    }

    // Crear tabla
    let html = '<table class="tabla-calificaciones"><thead><tr>';
    html += "<th>Nombre</th>";
    html += "<th>No. Control</th>";

    for (let i = 1; i <= numParciales; i++) {
      html += `<th>Parcial ${i}</th>`;
    }

    html += "<th>Promedio</th></tr></thead><tbody>";

    calificaciones.forEach((cal) => {
      html += "<tr>";
      html += `<td>${cal.nombre}</td>`;
      html += `<td style="font-family: monospace;">${cal.numero_control}</td>`;

      for (let i = 1; i <= numParciales; i++) {
        const valor = cal.parciales[`parcial${i}`] || "";
        html += `<td>
                    <input type="number" 
                           min="0" max="100" step="0.1"
                           value="${valor}"
                           data-alumno-id="${cal.alumno_id}"
                           data-parcial="${i}"
                           onchange="actualizarCalificacion(this)">
                </td>`;
      }

      const clasePromedio =
        cal.promedio >= 90
          ? "promedio-excelente"
          : cal.promedio >= 80
          ? "promedio-bueno"
          : cal.promedio >= 70
          ? "promedio-regular"
          : "promedio-reprobado";

      const textoSemana =
        cal.promedio < 70 ? '<span class="semana17">Semana 17</span>' : "";

      html += `<td><span class="promedio-valor ${clasePromedio}">${cal.promedio}${textoSemana}</span></td>`;
      html += "</tr>";
    });

    html += "</tbody></table>";

    document.getElementById("tabla-calificaciones-container").innerHTML = html;
    document.getElementById("contenedor-tabla-calificaciones").style.display =
      "block";
  } catch (err) {
    console.error("Error cargando calificaciones:", err);
    mostrarMensaje("Error al cargar calificaciones", "error");
  }
}

async function actualizarCalificacion(input) {
  const alumnoId = parseInt(input.dataset.alumnoId);
  const parcial = parseInt(input.dataset.parcial);
  const calificacion = parseFloat(input.value) || 0;

  if (calificacion < 0 || calificacion > 100) {
    mostrarMensaje("La calificación debe estar entre 0 y 100", "error");
    input.value = "";
    return;
  }

  try {
    const resp = await fetch(
      `${API_URL}/api/grupos/${grupoActualId}/calificaciones`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alumno_id: alumnoId, parcial, calificacion }),
      }
    );

    if (resp.ok) {
      // Actualizar promedio
      setTimeout(() => cargarCalificaciones(), 500);
    } else {
      const error = await resp.json();
      mostrarMensaje("Error: " + error.error, "error");
    }
  } catch (err) {
    console.error("Error actualizando calificación:", err);
    mostrarMensaje("Error al guardar calificación", "error");
  }
}

// ============== BÚSQUEDA DE ALUMNO ==============

async function buscarAlumno() {
  const numeroControl = document
    .getElementById("input-buscar-alumno")
    .value.trim()
    .toUpperCase();

  if (!numeroControl) {
    mostrarMensaje("Ingresa un número de control", "error");
    return;
  }

  // Validar formato
  const regex = /^IS\d{8}$/;
  if (!regex.test(numeroControl)) {
    mostrarMensaje(
      "Formato inválido. Debe ser IS seguido de 8 dígitos",
      "error"
    );
    return;
  }

  try {
    // Buscar en todos los grupos
    const respGrupos = await fetch(`${API_URL}/api/grupos`);
    const grupos = await respGrupos.json();

    let alumnoEncontrado = null;
    let grupoDelAlumno = null;

    // Buscar el alumno en cada grupo
    for (const grupo of grupos) {
      const respAlumnos = await fetch(
        `${API_URL}/api/grupos/${grupo.id}/alumnos`
      );
      const alumnos = await respAlumnos.json();

      const alumno = alumnos.find((a) => a.numero_control === numeroControl);
      if (alumno) {
        alumnoEncontrado = alumno;
        grupoDelAlumno = grupo;
        break;
      }
    }

    if (!alumnoEncontrado) {
      mostrarMensaje(
        "No se encontró ningún alumno con ese número de control",
        "error"
      );
      document.getElementById("resultado-busqueda").style.display = "none";
      return;
    }

    // Mostrar información del alumno
    mostrarResumenAlumno(alumnoEncontrado, grupoDelAlumno);
  } catch (err) {
    console.error("Error buscando alumno:", err);
    mostrarMensaje("Error al buscar alumno", "error");
  }
}

async function mostrarResumenAlumno(alumno, grupo) {
  // Información básica
  document.getElementById("info-alumno").innerHTML = `
    <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin-bottom: 10px;">
      <p style="margin: 5px 0;"><strong>Nombre:</strong> ${alumno.nombre}</p>
      <p style="margin: 5px 0;"><strong>Número de Control:</strong> <code>${alumno.numero_control}</code></p>
      <p style="margin: 5px 0;"><strong>Grupo:</strong> ${grupo.nombre}</p>
      <p style="margin: 5px 0;"><strong>Parciales:</strong> ${grupo.num_parciales}</p>
    </div>
  `;

  // Obtener calificaciones
  try {
    const respCal = await fetch(
      `${API_URL}/api/grupos/${grupo.id}/calificaciones`
    );
    const calificaciones = await respCal.json();

    const calAlumno = calificaciones.find((c) => c.alumno_id === alumno.id);

    if (
      calAlumno &&
      calAlumno.calificaciones &&
      calAlumno.calificaciones.length > 0
    ) {
      const cals = calAlumno.calificaciones;
      const promedio = calAlumno.promedio || 0;

      let clasePromedio = "promedio-reprobado";
      if (promedio >= 90) clasePromedio = "promedio-excelente";
      else if (promedio >= 80) clasePromedio = "promedio-bueno";
      else if (promedio >= 70) clasePromedio = "promedio-regular";

      let htmlCals = `
        <table class="tabla-calificaciones">
          <thead>
            <tr>
              <th>Parcial</th>
              <th>Calificación</th>
            </tr>
          </thead>
          <tbody>
      `;

      cals.forEach((cal) => {
        htmlCals += `
          <tr>
            <td>Parcial ${cal.parcial}</td>
            <td><strong>${cal.calificacion}</strong></td>
          </tr>
        `;
      });

      htmlCals += `
          </tbody>
        </table>
        <div style="margin-top: 15px; text-align: center;">
          <p style="margin-bottom: 8px; font-weight: bold;">Promedio Final:</p>
          <span class="promedio-valor ${clasePromedio}">${promedio.toFixed(
        1
      )}</span>
        </div>
      `;

      document.getElementById("calificaciones-alumno").innerHTML = htmlCals;
    } else {
      document.getElementById("calificaciones-alumno").innerHTML = `
        <p class="texto-vacio">No hay calificaciones registradas</p>
      `;
    }

    // Obtener asistencias
    const respAsis = await fetch(
      `${API_URL}/api/grupos/${grupo.id}/asistencia`
    );

    if (!respAsis.ok) {
      throw new Error("Error al obtener asistencias");
    }

    const asistencias = await respAsis.json();

    const asistenciasAlumno = asistencias.filter(
      (a) => a.alumno_id === alumno.id
    );

    if (asistenciasAlumno.length > 0) {
      const presente = asistenciasAlumno.filter(
        (a) => a.estado === "Presente"
      ).length;
      const ausente = asistenciasAlumno.filter(
        (a) => a.estado === "Ausente"
      ).length;
      const retardo = asistenciasAlumno.filter(
        (a) => a.estado === "Retardo"
      ).length;
      const justificado = asistenciasAlumno.filter(
        (a) => a.estado === "Justificado"
      ).length;
      const total = asistenciasAlumno.length;
      const porcentaje = total > 0 ? ((presente / total) * 100).toFixed(1) : 0;

      document.getElementById("asistencias-alumno").innerHTML = `
        <div style="background: #f8f9fa; padding: 15px; border-radius: 5px;">
          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 15px;">
            <div>
              <strong>✓ Presente:</strong> ${presente}
            </div>
            <div>
              <strong>✗ Ausente:</strong> ${ausente}
            </div>
            <div>
              <strong>🕐 Retardo:</strong> ${retardo}
            </div>
            <div>
              <strong>📄 Justificado:</strong> ${justificado}
            </div>
          </div>
          <div style="margin-top: 10px;">
            <p style="margin-bottom: 5px;"><strong>Total de registros:</strong> ${total}</p>
            <div class="barra-porcentaje">
              <div class="barra-fill" style="width: ${porcentaje}%"></div>
            </div>
            <p style="margin-top: 5px; text-align: center; font-weight: bold; color: #4caf50;">
              ${porcentaje}% de asistencia
            </p>
          </div>
        </div>
      `;
    } else {
      document.getElementById("asistencias-alumno").innerHTML = `
        <p class="texto-vacio">No hay asistencias registradas</p>
      `;
    }

    document.getElementById("resultado-busqueda").style.display = "block";
  } catch (err) {
    console.error("Error cargando datos del alumno:", err);
    mostrarMensaje("Error al cargar información del alumno", "error");
  }
}

// ============== INICIALIZACIÓN ==============

document.addEventListener("DOMContentLoaded", () => {
  console.log("✅ Sistema de Gestor de Profesores iniciado");
});
