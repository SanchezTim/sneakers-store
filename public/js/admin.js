"use strict";

const URL_API_LOCAL = "/api";

document.addEventListener("DOMContentLoaded", () => {
  const sesion = JSON.parse(localStorage.getItem("usuario"));
  if (!sesion || sesion.rol !== "admin") {
    alert("❌ ¡Acceso denegado! Área restringida para administradores.");
    window.location.href = "index.html";
  } else {
    window.cargarDashboardCompleto();
  }
});

window.cambiarPestañaAdmin = function(identificadorPane) {
  document.querySelectorAll(".menu-tab-btn").forEach(btn => btn.classList.remove("active"));
  document.querySelectorAll(".dashboard-pane").forEach(pane => pane.classList.remove("active"));

  const botonActivo = document.querySelector(`[onclick="cambiarPestañaAdmin('${identificadorPane}')"]`);
  if (botonActivo) botonActivo.classList.add("active");

  const paneActivo = document.getElementById(`pane-${identificadorPane}`);
  if (paneActivo) paneActivo.classList.add("active");

  const elTitulo = document.getElementById("header-pestaña-titulo");
  const elSubtitulo = document.querySelector(".welcome-text p");

  if (elTitulo && elSubtitulo) {
    const contenidos = {
      'kpis': { titulo: 'Resumen General', subtitulo: 'Monitoreo de actividad y rendimiento comercial en tiempo real.' },
      'inventario': { titulo: 'Control de Inventario', subtitulo: 'Visualiza, edita existencias y gestiona los precios del catálogo base.' },
      'usuarios': { titulo: 'Gestión de Clientes', subtitulo: 'Controla las credenciales del sistema, asigna privilegios o da de baja cuentas.' }
    };
    if (contenidos[identificadorPane]) {
      elTitulo.textContent = contenidos[identificadorPane].titulo;
      elSubtitulo.textContent = contenidos[identificadorPane].subtitulo;
    }
  }
};
window.cargarDashboardCompleto = function() {
  console.log("🔄 Sincronizando datos con el panel de administración...");
  
  // 1. CARGAR E INYECTAR PRODUCTOS (INVENTARIO)
  fetch(`${URL_API_LOCAL}/admin/productos`)
    .then(res => res.json())
    .then(res => {
      const tbody = document.getElementById("tabla-admin-productos");
      if (!tbody) {
        console.warn("⚠️ Nota: No se encontró el elemento 'tabla-admin-productos' en esta vista.");
        return;
      }
      
      tbody.innerHTML = ""; 

      // CORRECCIÓN TOLERANTE: Obtenemos el arreglo de productos sin importar cómo responda el backend
      const arrProductos = res.productos || (Array.isArray(res) ? res : []);

      if (arrProductos.length > 0) {
        arrProductos.forEach(tenis => {
          const alertaStyle = Number(tenis.stock || 0) <= 3 
            ? 'color:#d93838; font-weight:800; background:#fff0f0; padding:2px 6px; border-radius:4px;' 
            : 'font-weight:700;';
          
          const nombreEscapado = String(tenis.nombre || '').replace(/'/g, "\\'");
          const marcaEscapada = String(tenis.marca || 'Nike').replace(/'/g, "\\'");
          const imagenEscapada = String(tenis.url_imagen || 'images/nike1.jpg').replace(/'/g, "\\'");
          const categoriaEscapada = String(tenis.categoria || 'Lifestyle').replace(/'/g, "\\'");
          const descEscapada = String(tenis.descripcion || '').replace(/'/g, "\\'");
          const precioBase = Number(tenis.precio || 0);
          const stockReal = Number(tenis.stock || 0);

          tbody.innerHTML += `
            <tr style="border-bottom: 1px solid var(--line);">
              <td style="padding:12px 8px;">#${tenis.id}</td>
              <td style="padding:12px 8px; font-weight:600;">${String(tenis.nombre)}</td>
              <td style="padding:12px 8px;">${String(tenis.marca || 'Sneakers')}</td>
              <td style="padding:12px 8px;">$${precioBase.toLocaleString('es-MX')}</td>
              <td style="padding:12px 8px;"><span style="${alertaStyle}">${stockReal} u.</span></td>
              <td style="padding:12px 8px; text-align:center;">
                <div style="display: flex; gap: 6px; justify-content: center;">
                  <button onclick="window.abrirModalStock(${tenis.id}, ${stockReal}, '${nombreEscapado}', ${precioBase}, '${marcaEscapada}', '${imagenEscapada}', '${categoriaEscapada}', '${descEscapada}')" style="background-color: #2196F3; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">✏️</button>
                  <button onclick="window.ejecutarEliminarProducto(${tenis.id}, '${nombreEscapado}')" style="background-color: #f44336; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">🗑️</button>
                </div>
              </td>
            </tr>
          `;
        });
      } else {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--muted);">No se encontraron productos en el inventario.</td></tr>`;
      }
    })
    .catch(err => console.error("Error al descargar inventario:", err));

  // 2. CARGAR E INYECTAR BITÁCORA
  fetch(`${URL_API_LOCAL}/admin/movimientos`)
    .then(res => res.json())
    .then(res => {
      const logBox = document.getElementById("bitacora-movimientos-lista");
      if (!logBox) return;
      logBox.innerHTML = "";
      if (res.exito && res.movimientos && res.movimientos.length > 0) {
        res.movimientos.forEach(log => {
          const hora = new Date(log.fecha).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
          logBox.innerHTML += `
            <div style="background:#fbfbfa; border:1px solid var(--line); border-radius:8px; padding:10px 12px; font-size:12px; line-height:1.4;">
              <div style="display:flex; justify-content:space-between; font-weight:700; color:var(--muted); margin-bottom:4px;">
                <span>📝 Transacción</span>
                <span style="font-weight:500; font-size:11px; margin-left:auto;">⏱️ ${hora}</span>
              </div>
              <p style="margin:0; color:var(--ink); font-weight:500;">${String(log.descripcion)}</p>
            </div>`;
        });
      } else {
        logBox.innerHTML = `<div style="text-align:center; color:var(--muted); font-size:12px; padding:20px 0;">Sin registros históricos.</div>`;
      }
    }).catch(err => console.error("Error al mapear bitácora:", err));
  // 3. CARGAR E INYECTAR USUARIOS (CON VALIDACIÓN DE SEGURIDAD ANTICAÍDAS)
  fetch(`${URL_API_LOCAL}/admin/usuarios`)
    .then(res => res.json())
    .then(res => {
      const todasLasTablas = document.querySelectorAll("table tbody");
      
      // CORRECCIÓN MINUCIOSA: Si la tabla no está en el DOM actual, salimos sin interrumpir el flujo
      if (!todasLasTablas || todasLasTablas.length < 2) {
        console.log("ℹ️ La tabla de usuarios no está renderizada en la sección activa actualmente.");
        return;
      }
      
      let tbodyUsuarios = todasLasTablas[1];
      tbodyUsuarios.innerHTML = "";
      
      if (res.exito && res.usuarios) {
        res.usuarios.forEach(user => {
          const rolBadge = user.rol === 'admin' ? 'background:#fff2e9; color:var(--orange); font-weight:800; padding:2px 8px; border-radius:12px; font-size:11px;' : 'background:#f0efea; color:var(--muted); font-weight:600; padding:2px 8px; border-radius:12px; font-size:11px;';
          tbodyUsuarios.innerHTML += `
            <tr style="border-bottom: 1px solid var(--line);">
              <td style="padding:12px 8px; color:var(--muted);">#${user.id}</td>
              <td style="padding:12px 8px; font-weight:700; color:var(--ink);">${String(user.nombre)}</td>
              <td style="padding:12px 8px; font-weight:500;">${String(user.email)}</td>
              <td style="padding:12px 8px;"><span style="${rolBadge}">${String(user.rol).toUpperCase()}</span></td>
              <td style="padding:12px 8px; text-align:center;">
                <button onclick="window.abrirModalRol(${user.id}, '${String(user.rol)}', '${String(user.nombre).replace(/'/g, "\\'")}')" style="background:none; border:none; cursor:pointer; font-size:1.1rem;">⚙️</button>
                <button onclick="window.ejecutarEliminarUsuario(${user.id}, '${String(user.nombre).replace(/'/g, "\\'")}')" style="background:none; border:none; color:#f44336; cursor:pointer; font-size:1.1rem; margin-left:6px;">🗑️</button>
              </td>
            </tr>`;
        });
      }
    }).catch(err => console.error("Error al descargar listado de usuarios:", err));
};
window.abrirModalStock = function(id, stockActual, nombreProducto, precioActual, marcaActual, imagenActual, categoriaActual, descripcionActual) {
  const overlay = document.getElementById("modalStockOverlay");
  const titulo = document.getElementById("modalProductoTitulo");
  if (!overlay) return;

  if (!id) {
    if (titulo) titulo.innerText = "Registrar Nuevo Calzado";
    document.getElementById("modNombre").value = "";
    document.getElementById("modMarca").value = "Nike";
    document.getElementById("modPrecio").value = "";
    document.getElementById("modStock").value = "";
    document.getElementById("modImagen").value = "";
    if(document.getElementById("modCategoria")) document.getElementById("modCategoria").value = "Lifestyle";
    if(document.getElementById("modDescripcion")) document.getElementById("modDescripcion").value = "";
  } else {
    if (titulo) titulo.innerText = `Modificar Calzado: ${nombreProducto}`;
    document.getElementById("modProductoId").value = id;
    document.getElementById("modNombre").value = nombreProducto;
    document.getElementById("modMarca").value = marcaActual || "Nike";
    document.getElementById("modPrecio").value = precioActual;
    document.getElementById("modStock").value = stockActual;
    document.getElementById("modImagen").value = imagenActual || "";
    if(document.getElementById("modCategoria")) document.getElementById("modCategoria").value = categoriaActual || "Lifestyle";
    if(document.getElementById("modDescripcion")) document.getElementById("modDescripcion").value = descripcionActual || "";
  }

  overlay.style.display = "flex";
};

window.cerrarModalStock = function() { 
  const overlay = document.getElementById("modalStockOverlay");
  if (overlay) overlay.style.display = "none"; 
};
window.procesarGuardarProducto = function() {
  const id = document.getElementById("modProductoId") ? document.getElementById("modProductoId").value : "";
  const sesion = JSON.parse(localStorage.getItem("usuario"));
  const adminName = sesion ? sesion.nombre : "Administrador";

  // CORRECCIÓN FLEXIBLE: Intentamos leer tanto el ID 'modNombre' como el ID 'nombre' por si acaso
  const inputNombre = document.getElementById("modNombre") || document.getElementById("nombre");
  const inputPrecio = document.getElementById("modPrecio") || document.getElementById("precio");
  const inputStock = document.getElementById("modStock") || document.getElementById("stock");
  const inputImagen = document.getElementById("modImagen") || document.getElementById("imagen");
  const inputCategoria = document.getElementById("modCategoria") || document.getElementById("categoria");
  const inputDescripcion = document.getElementById("modDescripcion") || document.getElementById("descripcion");
  const inputMarca = document.getElementById("modMarca") || document.getElementById("marca");

  const payload = {
     nombre: inputNombre ? inputNombre.value.trim() : "",
     marca: inputMarca ? inputMarca.value : "Nike",
     precio: inputPrecio ? parseFloat(inputPrecio.value) : NaN,
     stock: inputStock ? parseInt(inputStock.value, 10) : NaN,
     url_imagen: (inputImagen && inputImagen.value.trim()) ? inputImagen.value.trim() : "images/nike1.jpg",
     categoria: inputCategoria ? inputCategoria.value.trim() : "Lifestyle",
     descripcion: inputDescripcion ? inputDescripcion.value.trim() : "",
     usuarioAdmin: adminName
  };

  // Validación limpia en consola para que veas qué campo está fallando si persiste
  console.log("Datos capturados para enviar a Clever Cloud:", payload);

  if (!payload.nombre || isNaN(payload.precio) || payload.precio <= 0 || isNaN(payload.stock) || payload.stock < 0) {
    return alert("❌ Por favor, llena todos los campos con valores numéricos y de texto lógicos.");
  }

  const url = id ? `${URL_API_LOCAL}/admin/productos/${id}` : `${URL_API_LOCAL}/admin/productos`;
  const metodo = id ? 'PUT' : 'POST';

  fetch(url, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  .then(res => res.json())
  .then(data => {
    if (data.exito) {
      alert(id ? "✅ ¡Cambios guardados correctamente en MySQL!" : "✅ ¡Nuevo calzado añadido al catálogo!");
      
      // Limpiamos los campos del formulario tras un registro exitoso
      if(inputNombre) inputNombre.value = "";
      if(inputPrecio) inputPrecio.value = "";
      if(inputStock) inputStock.value = "";
      if(inputImagen) inputImagen.value = "";
      if(inputDescripcion) inputDescripcion.value = "";
      
      // Regresamos a la pestaña de inventario y recargamos
      if(window.cambiarPestañaAdmin) window.cambiarPestañaAdmin('inventario');
      window.cargarDashboardCompleto();
    } else {
      alert(`Error al guardar: ${data.mensaje}`);
    }
  })
  .catch(() => alert("❌ Fallo de red al conectar con los servicios de Clever Cloud."));
};

window.ejecutarEliminarProducto = function(id, nombre) {
  if (confirm(`⚠️ ¿Estás seguro de que deseas eliminar permanentemente el modelo "${nombre}" del catálogo comercial de Clever Cloud?`)) {
    fetch(`${URL_API_LOCAL}/admin/productos/${id}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(data => {
        if (data.exito) {
          alert("✅ Producto eliminado exitosamente de la base de datos.");
          window.cargarDashboardCompleto();
        } else {
          alert(`Error al remover: ${data.mensaje}`);
        }
      })
      .catch(err => console.error("❌ Error en petición DELETE:", err));
  }
};

window.ejecutarEliminarUsuario = function(id, nombre) {
  if (confirm(`⚠️ ¿Estás seguro de que deseas eliminar permanentemente la cuenta de "${nombre}" de Clever Cloud?`)) {
    fetch(`${URL_API_LOCAL}/admin/usuarios/${id}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(data => {
        if (data.exito) {
          alert("✅ Cuenta de cliente removida con éxito de la nube.");
          window.cargarDashboardCompleto();
        } else {
          alert(`Error: ${data.mensaje}`);
        }
      })
      .catch(() => alert("❌ Error de red al intentar dar de baja el usuario."));
  }
};

window.abrirModalRol = function(id, rolActual, nombreUsuario) {
  const overlay = document.getElementById("modalRolOverlay");
  const txtUsuario = document.getElementById("modalRolInputTitle");
  const selectRol = document.getElementById("modalRolSelect");
  const inputId = document.getElementById("modalRolInputId");
  if (!overlay || !txtUsuario || !selectRol || !inputId) return;
  txtUsuario.textContent = nombreUsuario; selectRol.value = rolActual; inputId.value = id; overlay.style.display = "flex";
};

window.cerrarModalRol = function() { document.getElementById("modalRolOverlay").style.display = "none"; };

window.procesarGuardarRol = function() {
  const id = document.getElementById("modalRolInputId").value;
  const nuevoRol = document.getElementById("modalRolSelect").value;

  fetch(`${URL_API_LOCAL}/admin/usuarios/rol`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: id, nuevoRol: nuevoRol })
  })
  .then(res => res.json())
  .then(data => { if (data.exito) { window.cerrarModalRol(); window.cargarDashboardCompleto(); } else { alert(`Error: ${data.mensaje}`); } })
  .catch(() => alert("❌ Error de red al cambiar los privilegios de la cuenta."));
};

window.cerrarSesionAdmin = function() { localStorage.removeItem("usuario"); window.location.href = "index.html"; };
