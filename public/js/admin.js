"use strict";

const URL_API_LOCAL = "/api";

// Guardián Escolar de Seguridad: Evita accesos fraudulentos por URL
document.addEventListener("DOMContentLoaded", () => {
  const sesion = JSON.parse(localStorage.getItem("usuario"));
  if (!sesion || sesion.rol !== "admin") {
    alert("❌ ¡Acceso denegado! Área restringida para administradores.");
    window.location.href = "index.html";
  } else {
    window.cargarDashboardCompleto();
  }
});
// Controlador dinámico para cambiar de pestañas en el Sidebar sin recargar la página
window.cambiarPestañaAdmin = function(identificadorPane) {
  document.querySelectorAll(".menu-tab-btn").forEach(btn => {
    btn.classList.remove("active");
  });

  document.querySelectorAll(".dashboard-pane").forEach(pane => {
    pane.classList.remove("active");
  });

  const botonActivo = document.querySelector(`[onclick="cambiarPestañaAdmin('${identificadorPane}')"]`);
  if (botonActivo) botonActivo.classList.add("active");

  const paneActivo = document.getElementById(`pane-${identificadorPane}`);
  if (paneActivo) paneActivo.classList.add("active");

  const elTitulo = document.getElementById("header-pestaña-titulo");
  const elSubtitulo = document.querySelector(".welcome-text p"); // Detecta el subtítulo dinámicamente

  if (elTitulo && elSubtitulo) {
    const contenidos = {
      'kpis': {
        titulo: 'Resumen General',
        subtitulo: 'Monitoreo de actividad y rendimiento comercial en tiempo real.'
      },
      'inventario': {
        titulo: 'Control de Inventario',
        subtitulo: 'Visualiza, edita existencias y gestiona los precios del catálogo base.'
      },
      
      'usuarios': {
        titulo: 'Gestión de Clientes',
        subtitulo: 'Controla las credenciales del sistema, asigna privilegios o da de baja cuentas.'
      }
    };

    if (contenidos[identificadorPane]) {
      elTitulo.textContent = contenidos[identificadorPane].titulo;
      elSubtitulo.textContent = contenidos[identificadorPane].subtitulo;
    }
  }
};

// Función Coordinadora: Descarga todos los datos de los servicios backend
window.cargarDashboardCompleto = function() {
  console.log("🔄 Sincronizando datos con el panel de administración...");

  // 1. Cargar KPIs superiores (Modelos, Existencias y Alertas)
  fetch(`${URL_API_LOCAL}/admin/stats`)
    .then(res => res.json())
    .then(res => {
      if (res.exito && res.data) {
        const stats = Array.isArray(res.data) ? res.data[0] : res.data;
        const elModelos = document.getElementById("kpi-modelos");
        const elStock = document.getElementById("kpi-stock");
        const elAlerta = document.getElementById("kpi-alerta");

        if (elModelos) elModelos.textContent = stats.total_modelos || 0;
        if (elStock) elStock.textContent = `${stats.stock_total || 0} pares`;
        if (elAlerta) elAlerta.textContent = `${stats.stock_bajo || 0} modelos`;
      }
    })
    .catch(err => console.error("Error al descargar KPIs:", err));

  // 2. Mapear tabla física de inventario (Sincroniza precios normales y de oferta)
  fetch(`${URL_API_LOCAL}/admin/productos`)
    .then(res => res.json())
    .then(res => {
      const tbody = document.getElementById("tabla-admin-productos");
      if (!tbody) return;
      tbody.innerHTML = "";

      if (res.exito && res.productos) {
        res.productos.forEach(tenis => {
          const alertaStyle = tenis.stock <= 3 
            ? 'color:#d93838; font-weight:800; background:#fff0f0; padding:2px 6px; border-radius:4px;' 
            : 'font-weight:700;';
          
          const nombreEscapado = String(tenis.nombre).replace(/'/g, "\\'");
          const precioBase = Number(tenis.precio || 0);
          const precioPromo = tenis.precio_oferta ? Number(tenis.precio_oferta) : 0;

          tbody.innerHTML += `
            <tr style="border-bottom: 1px solid var(--line);">
            <td style="padding:12px 8px;">#${tenis.id}</td>
            <td style="padding:12px 8px; font-weight:600;">${String(tenis.nombre)}</td>
            <td style="padding:12px 8px;">${String(tenis.marca || 'Sneakers')}</td>
            <td style="padding:12px 8px;">$${precioBase.toLocaleString('es-MX')}</td>
            <td style="padding:12px 8px;"><span style="${alertaStyle}">${tenis.stock} u.</span></td>
            <td style="padding:12px 8px; text-align:center;">
              <div style="display: flex; gap: 6px; justify-content: center;">
                <!-- Botón Editar (Lápiz Azul) -->
                <button onclick="abrirModalEditar(${tenis.id}, '${nombreEscapado}', '${String(tenis.marca).replace(/'/g, "\\'")}', ${precioBase}, ${tenis.stock})" style="background-color: #2196F3; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">✏️</button>
                <!-- Botón Eliminar (Basurero Rojo) -->
                <button onclick="ejecutarEliminarProducto(${tenis.id}, '${nombreEscapado}')" style="background-color: #f44336; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">🗑️</button>
              </div>
            </td>
          </tr>
        `;
        });
      }
    })
    .catch(err => console.error("Error al descargar inventario:", err));
  // 3. Descargar el historial de la bitácora de auditoría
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
            </div>
          `;
        });
      } else {
        logBox.innerHTML = `<div style="text-align:center; color:var(--muted); font-size:12px; padding:20px 0;">Sin registros históricos.</div>`;
      }
    })
    .catch(err => console.error("Error al mapear bitácora:", err));

  // 4. Descargar listado de usuarios
  fetch(`${URL_API_LOCAL}/admin/usuarios`)
    .then(res => res.json())
    .then(res => {
      const tbodyUsuarios = document.getElementById("tabla-admin-usuarios");
      if (!tbodyUsuarios) return;
      tbodyUsuarios.innerHTML = "";

      if (res.exito && res.usuarios) {
        res.usuarios.forEach(user => {
          const rolBadge = user.rol === 'admin' 
            ? 'background:#fff2e9; color:var(--orange); font-weight:800; padding:2px 8px; border-radius:12px; font-size:11px;' 
            : 'background:#f0efea; color:var(--muted); font-weight:600; padding:2px 8px; border-radius:12px; font-size:11px;';
          
          tbody.innerHTML += `
            <tr style="border-bottom: 1px solid var(--line);">
            <td style="padding:12px 8px;">#${tenis.id}</td>
            <td style="padding:12px 8px; font-weight:600;">${String(tenis.nombre)}</td>
            <td style="padding:12px 8px;">${String(tenis.marca || 'Sneakers')}</td>
            <td style="padding:12px 8px;">$${precioBase.toLocaleString('es-MX')}</td>
            <td style="padding:12px 8px;"><span style="${alertaStyle}">${tenis.stock} u.</span></td>
            <td style="padding:12px 8px; text-align:center;">
              <div style="display: flex; gap: 6px; justify-content: center;">
                <!-- BOTÓN EDITAR: Llama a tu función original abrirModalStock -->
                <button onclick="window.abrirModalStock(${tenis.id}, ${tenis.stock}, '${nombreEscapado}', ${precioBase})" style="background-color: #2196F3; color: white; border: none; padding: 6px 10px; border-radius: 4px; cursor: pointer; font-size: 0.85rem;" title="Editar Existencias">✏️</button>
                
                <!-- BOTÓN ELIMINAR: Llama a la función eliminadora pasando el ID correcto -->
                <button onclick="window.ejecutarEliminarProducto(${tenis.id}, '${nombreEscapado}')" style="background-color: #f44336; color: white; border: none; padding: 6px 10px; border-radius: 4px; cursor: pointer; font-size: 0.85rem;" title="Eliminar Producto">🗑️</button>
              </div>
            </td>
          </tr>
        `;
        });
      }
    })
    .catch(err => console.error("Error al descargar listado de usuarios:", err));
};

window.eliminarUsuarioSistema = function(id, nombre) {
  if (confirm(`⚠️ ¿Seguro que deseas eliminar la cuenta de "${nombre}" (ID: #${id}) de los registros del sistema?`)) {
    fetch(`${URL_API_LOCAL}/admin/usuarios/${id}`, { method: 'DELETE' })
    .then(res => res.json())
    .then(data => {
      if (data.exito) window.cargarDashboardCompleto();
      else alert(`Error: ${data.mensaje}`);
    })
    .catch(() => alert("❌ Error de comunicación con el servidor al procesar la baja."));
  }
};

window.procesarCrearProducto = function(event) {
  event.preventDefault();
  const nombre = document.getElementById("new-prod-nombre").value.trim();
  const marca = document.getElementById("new-prod-marca").value;
  const precio = parseFloat(document.getElementById("new-prod-precio").value);
  const stock = parseInt(document.getElementById("new-prod-stock").value, 10);
  const sesion = JSON.parse(localStorage.getItem("usuario"));
  const adminName = sesion ? sesion.nombre : "Administrador";

  fetch(`${URL_API_LOCAL}/admin/productos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre, marca, precio, stock, usuarioAdmin: adminName })
  })
  .then(res => res.json())
  .then(data => {
    if (data.exito) {
      alert("✅ ¡Éxito! El nuevo modelo ha sido registrado en el catálogo.");
      document.getElementById("form-nuevo-producto-admin").reset();
      window.cargarDashboardCompleto();
      window.cambiarPestañaAdmin('inventario');
    } else { alert(`Error al registrar: ${data.mensaje}`); }
  })
  .catch(() => alert("❌ Fallo de comunicación al guardar el producto en el catálogo."));
};

window.abrirModalStock = function(id, stockActual, nombreProducto, precioActual, ofertaActual) {
  const overlay = document.getElementById("modalStockOverlay");
  const txtNombre = document.getElementById("modalStockModelTitle");
  const inputStock = document.getElementById("modalStockInputCantidad");
  const inputId = document.getElementById("modalStockInputId");
  
  const inputPrecio = document.getElementById("modalStockInputPrecio");
  const inputOferta = document.getElementById("modalStockInputOferta");

  if (!overlay || !txtNombre || !inputStock || !inputId || !inputPrecio || !inputOferta) return;

  txtNombre.textContent = nombreProducto; 
  inputStock.value = stockActual; 
  inputId.value = id;
  
  inputPrecio.value = precioActual || "";
  inputOferta.value = ofertaActual && ofertaActual > 0 ? ofertaActual : "";

  overlay.style.display = "flex";
};

window.cerrarModalStock = function() { 
  const overlay = document.getElementById("modalStockOverlay");
  if (overlay) overlay.style.display = "none"; 
};

window.procesarGuardarStock = function() {
  const id = document.getElementById("modalStockInputId").value;
  const inputCantidad = document.getElementById("modalStockInputCantidad").value;
  const inputPrecio = document.getElementById("modalStockInputPrecio").value;
  const inputOferta = document.getElementById("modalStockInputOferta").value;

  const nuevoStock = parseInt(inputCantidad.trim(), 10);
  const nuevoPrecio = parseFloat(inputPrecio.trim());
  const nuevaOferta = inputOferta.trim() !== "" ? parseFloat(inputOferta.trim()) : null;

  if (isNaN(nuevoStock) || nuevoStock < 0 || isNaN(nuevoPrecio) || nuevoPrecio <= 0) {
    return alert("❌ Por favor, ingresa cantidades y precios válidos.");
  }

  const sesion = JSON.parse(localStorage.getItem("usuario"));
  const adminName = sesion ? sesion.nombre : "Administrador";

  fetch(`${URL_API_LOCAL}/admin/productos/stock`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      id: id, 
      nuevoStock: nuevoStock, 
      nuevoPrecio: nuevoPrecio,
      nuevaOferta: nuevaOferta,
      usuarioAdmin: adminName 
    })
  })
  .then(res => res.json())
  .then(data => { 
    if (data.exito) { 
      window.cerrarModalStock(); 
      window.cargarDashboardCompleto(); 
    } else { 
      alert(`Error: ${data.mensaje}`); 
    } 
  })
  .catch(() => alert("❌ Fallo al actualizar los datos de inventario del producto."));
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
// ==========================================================================
// CONTROLADORES DEL CRUD UNIFICADO (AL FINAL DEL ARCHIVO)
// ==========================================================================
window.abrirModalCrear = function() {
  const modal = document.getElementById("modalModificar");
  if (!modal) return;

  const titulo = modal.querySelector("h3") || modal.querySelector(".modal-title");
  if (titulo) titulo.innerText = "Registrar Nuevo Lanzamiento";

  // Dejamos los campos vacíos indicando que es un nuevo registro
  document.getElementById("modProductoId").value = ""; 
  document.getElementById("modNombre").value = "";
  document.getElementById("modMarca").value = "";
  document.getElementById("modPrecio").value = "";
  document.getElementById("modStock").value = "";

  modal.style.display = "block";
};

window.abrirModalEditar = function(id, nombre, marca, precio, stock) {
  const modal = document.getElementById("modalModificar");
  if (!modal) return;

  const titulo = modal.querySelector("h3") || modal.querySelector(".modal-title");
  if (titulo) titulo.innerText = `Modificar Producto: ${nombre}`;

  // Cargamos los datos para editar el calzado existente
  document.getElementById("modProductoId").value = id;
  document.getElementById("modNombre").value = nombre;
  document.getElementById("modMarca").value = marca;
  document.getElementById("modPrecio").value = precio;
  document.getElementById("modStock").value = stock;

  modal.style.display = "block";
};

window.ejecutarEliminarProducto = function(id, nombre) {
  if (confirm(`¿Estás seguro de que deseas eliminar permanentemente el modelo "${nombre}"?`)) {
    fetch(`${URL_API_LOCAL}/admin/productos/${id}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(data => {
        if (data.exito) {
          alert("Producto eliminado del sistema.");
          window.cargarDashboardCompleto(); // Recarga la tabla y tus contadores dinámicamente
        } else {
          alert(`Error: ${data.mensaje}`);
        }
      })
      .catch(err => console.error("❌ Error en DELETE:", err));
  }
};
