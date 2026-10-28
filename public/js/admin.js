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
  // 1. Detectamos de forma estricta si el modal flotante está visible en pantalla
  const overlay = document.getElementById("modalStockOverlay");
  const esModalAbierto = overlay && (overlay.style.display === "flex" || overlay.style.display === "block");

  // 2. Si el modal está abierto, leemos el ID oculto para saber si es edición
  const id = esModalAbierto ? (document.getElementById("modProductoId") ? document.getElementById("modProductoId").value : "") : "";
  
  const sesion = JSON.parse(localStorage.getItem("usuario"));
  const adminName = sesion ? sesion.nombre : "Administrador";

  let payload = {};

  if (esModalAbierto) {
    // ✏️ MODO EDICIÓN (Captura exclusiva de la ventana flotante)
    payload = {
      nombre: document.getElementById("modNombre") ? document.getElementById("modNombre").value.trim() : "",
      marca: document.getElementById("modMarca") ? document.getElementById("modMarca").value : "Nike",
      precio: document.getElementById("modPrecio") ? parseFloat(document.getElementById("modPrecio").value) : NaN,
      stock: document.getElementById("modStock") ? parseInt(document.getElementById("modStock").value, 10) : NaN,
      url_imagen: (document.getElementById("modImagen") && document.getElementById("modImagen").value.trim()) ? document.getElementById("modImagen").value.trim() : "images/nike1.jpg",
      categoria: document.getElementById("modCategoria") ? document.getElementById("modCategoria").value.trim() : "Lifestyle",
      descripcion: document.getElementById("modDescripcion") ? document.getElementById("modDescripcion").value.trim() : "",
      usuarioAdmin: adminName
    };
  } else {
    // ➕ MODO REGISTRO (Captura exclusiva del formulario estático de fondo)
    payload = {
      nombre: document.getElementById("nombre") ? document.getElementById("nombre").value.trim() : "",
      marca: document.getElementById("marca") ? document.getElementById("marca").value : "Nike",
      precio: document.getElementById("precio") ? parseFloat(document.getElementById("precio").value) : NaN,
      stock: document.getElementById("stock") ? parseInt(document.getElementById("stock").value, 10) : NaN,
      url_imagen: (document.getElementById("imagen") && document.getElementById("imagen").value.trim()) ? document.getElementById("imagen").value.trim() : "images/nike1.jpg",
      categoria: document.getElementById("categoria") ? document.getElementById("categoria").value.trim() : "Lifestyle",
      descripcion: document.getElementById("descripcion") ? document.getElementById("descripcion").value.trim() : "",
      usuarioAdmin: adminName
    };
  }

  console.log("Datos direccionados correctamente para enviar a Clever Cloud:", payload);

  // Validación de seguridad para evitar campos vacíos o corruptos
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
      
      // Limpieza inteligente de campos según el formulario utilizado
      if (esModalAbierto) {
        window.cerrarModalStock();
      } else {
        if(document.getElementById("nombre")) document.getElementById("nombre").value = "";
        if(document.getElementById("precio")) document.getElementById("precio").value = "";
        if(document.getElementById("stock")) document.getElementById("stock").value = "";
        if(document.getElementById("imagen")) document.getElementById("imagen").value = "";
        if(document.getElementById("descripcion")) document.getElementById("descripcion").value = "";
      }
      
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
