"use strict";

// Ruta relativa universal compatible con local (XAMPP) y producción (Clever Cloud)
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

// NUEVO: Controlador dinámico para cambiar de pestañas en el Sidebar sin recargar la página
window.cambiarPestañaAdmin = function(identificadorPane) {
  // 1. Apagamos y deseleccionamos todos los botones del menú lateral
  document.querySelectorAll(".menu-tab-btn").forEach(btn => {
    btn.classList.remove("active");
  });

  // 2. Apagamos todas las ventanas de visualización de contenido
  document.querySelectorAll(".dashboard-pane").forEach(pane => {
    pane.classList.remove("active");
  });

  // 3. Buscamos el botón específico que presionó el usuario y lo encendemos
  const botonActivo = document.querySelector(`[onclick="cambiarPestañaAdmin('${identificadorPane}')"]`);
  if (botonActivo) botonActivo.classList.add("active");

  // 4. Encendemos únicamente la ventana que corresponde al identificador seleccionado
  const paneActivo = document.getElementById(`pane-${identificadorPane}`);
  if (paneActivo) paneActivo.classList.add("active");

  // 5. Cambiamos de forma dinámica el título principal de la cabecera
  const elTitulo = document.getElementById("header-pestaña-titulo");
  if (elTitulo) {
    const titulos = {
      'kpis': 'Resumen General',
      'inventario': 'Control de Inventario',
      'nuevo-producto': 'Registrar Lanzamiento',
      'usuarios': 'Gestión de Clientes'
    };
    elTitulo.textContent = titulos[identificadorPane] || 'Dashboard';
  }
};
// Función Coordinadora: Descarga todos los datos de la base de datos remota
window.cargarDashboardCompleto = function() {
  console.log("🔄 Sincronizando datos con el panel MySQL...");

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

  // 2. Mapear tabla física de inventario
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
          
          tbody.innerHTML += `
            <tr style="border-bottom: 1px solid var(--line);">
              <td style="padding:12px 8px;">#${tenis.id}</td>
              <td style="padding:12px 8px; font-weight:600;">${String(tenis.nombre)}</td>
              <td style="padding:12px 8px;">${String(tenis.marca || 'Sneakers')}</td>
              <td style="padding:12px 8px;">$${Number(tenis.precio).toLocaleString('es-MX')}</td>
              <td style="padding:12px 8px;"><span style="${alertaStyle}">${tenis.stock} u.</span></td>
              <td style="padding:12px 8px; text-align:center;">
                <button onclick="abrirModalStock(${tenis.id}, ${tenis.stock}, '${String(tenis.nombre).replace(/'/g, "\\'")}')" class="btn-table-action edit" title="Editar existencias">⚙️</button>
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

  // 4. Descargar listado de usuarios y clientes registrados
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
          
          tbodyUsuarios.innerHTML += `
            <tr style="border-bottom: 1px solid var(--line);">
              <td style="padding:12px 8px; color:var(--muted);">#${user.id}</td>
              <td style="padding:12px 8px; font-weight:700; color:var(--ink);">${String(user.nombre)}</td>
              <td style="padding:12px 8px; font-weight:500;">${String(user.email)}</td>
              <td style="padding:12px 8px;"><span style="${rolBadge}">${String(user.rol).toUpperCase()}</span></td>
              <td style="padding:12px 8px; text-align:center;">
                <button onclick="abrirModalRol(${user.id}, '${String(user.rol)}', '${String(user.nombre).replace(/'/g, "\\'")}')" class="btn-table-action edit" title="Cambiar Privilegios de Cuenta">👤</button>
              </td>
            </tr>
          `;
        });
      }
    })
    .catch(err => console.error("Error al descargar listado de usuarios:", err));
};
/* ==========================================================================
   LÓGICA OPERACIONAL DE LOS MODALES VISUALES Y ALTAS DE CATÁLOGO
   ========================================================================== */

// NUEVO: Función para Procesar y Agregar un Producto Completo a la Base de Datos Remota
window.procesarCrearProducto = function(event) {
  event.preventDefault(); // Evitamos que la página parpadee o se recargue

  const nombre = document.getElementById("new-prod-nombre").value.trim();
  const marca = document.getElementById("new-prod-marca").value;
  const precio = parseFloat(document.getElementById("new-prod-precio").value);
  const stock = parseInt(document.getElementById("new-prod-stock").value, 10);

  const sesion = JSON.parse(localStorage.getItem("usuario"));
  const adminName = sesion ? sesion.nombre : "Administrador";

  // Enviamos la petición POST para registrar el calzado de forma permanente
  fetch(`${URL_API_LOCAL}/admin/productos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre, marca, precio, stock, usuarioAdmin: adminName })
  })
  .then(res => res.json())
  .then(data => {
    if (data.exito) {
      alert("✅ ¡Éxito! El nuevo par de sneakers ha sido dado de alta en MySQL.");
      document.getElementById("form-nuevo-producto-admin").reset(); // Limpia los campos del formulario
      window.cargarDashboardCompleto(); // Recarga los KPIs y las listas en segundo plano
      cambiarPestañaAdmin('inventario'); // Mueve al administrador de vuelta a la tabla
    } else {
      alert(`Error al registrar: ${data.mensaje}`);
    }
  })
  .catch(() => alert("❌ Fallo de comunicación al inyectar producto en la nube."));
};

// Controladores Visuales: Modificación de Stock
window.abrirModalStock = function(id, stockActual, nombreProducto) {
  const overlay = document.getElementById("modalStockOverlay");
  const txtNombre = document.getElementById("modalStockProductoNombre");
  const inputStock = document.getElementById("modalStockInputCantidad");
  const inputId = document.getElementById("modalStockInputId");

  if (!overlay || !txtNombre || !inputStock || !inputId) return;

  txtNombre.textContent = nombreProducto;
  inputStock.value = stockActual;
  inputId.value = id;
  overlay.style.display = "flex";
};

window.cerrarModalStock = function() {
  const overlay = document.getElementById("modalStockOverlay");
  if (overlay) overlay.style.display = "none";
};

window.procesarGuardarStock = function() {
  const id = document.getElementById("modalStockInputId").value;
  const inputCantidad = document.getElementById("modalStockInputCantidad").value;
  
  const nuevoStock = parseInt(inputCantidad.trim(), 10);
  if (isNaN(nuevoStock) || nuevoStock < 0) return alert("❌ Cantidad incorrecta.");

  const sesion = JSON.parse(localStorage.getItem("usuario"));
  const adminName = sesion ? sesion.nombre : "Administrador";

  fetch(`${URL_API_LOCAL}/admin/productos/stock`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: id, nuevoStock: nuevoStock, usuarioAdmin: adminName })
  })
  .then(res => res.json())
  .then(data => {
    if (data.exito) {
      cerrarModalStock();
      window.cargarDashboardCompleto();
    } else { alert(`Error: ${data.mensaje}`); }
  })
  .catch(() => alert("Fallo al actualizar el inventario físico en MySQL."));
};

// Controladores Visuales: Cambio Seguro de Roles
window.abrirModalRol = function(id, rolActual, nombreUsuario) {
  const overlay = document.getElementById("modalRolOverlay");
  const txtUsuario = document.getElementById("modalRolUsuarioNombre");
  const selectRol = document.getElementById("modalRolSelect");
  const inputId = document.getElementById("modalRolInputId");

  if (!overlay || !txtUsuario || !selectRol || !inputId) return;

  txtUsuario.textContent = nombreUsuario;
  selectRol.value = rolActual;
  inputId.value = id;
  overlay.style.display = "flex";
};

window.cerrarModalRol = function() {
  const overlay = document.getElementById("modalRolOverlay");
  if (overlay) overlay.style.display = "none";
};

window.procesarGuardarRol = function() {
  const id = document.getElementById("modalRolInputId").value;
  const nuevoRol = document.getElementById("modalRolSelect").value;

  fetch(`${URL_API_LOCAL}/admin/usuarios/rol`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: id, nuevoRol: nuevoRol })
  })
  .then(res => res.json())
  .then(data => {
    if (data.exito) {
      cerrarModalRol();
      window.cargarDashboardCompleto();
    } else { alert(`Error: ${data.mensaje}`); }
  })
  .catch(() => alert("Error de red al cambiar privilegio."));
};

window.cerrarSesionAdmin = function() {
  localStorage.removeItem("usuario");
  window.location.href = "index.html";
};

// Exportación formal al objeto global window
window.cambiarPestañaAdmin = cambiarPestañaAdmin;
