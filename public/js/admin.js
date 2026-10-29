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
        console.warn(" Nota: No se encontró el elemento 'tabla-admin-productos' en esta vista.");
        return;
      }
          tbody.innerHTML = "";

    const arrProductos = res.productos || (Array.isArray(res) ? res : []);

           // >>> EMPIEZA EL CÓDIGO NUEVO A AGREGAR <<<
    let totalModelos = arrProductos.length;
    let existenciaTotalPares = 0;
    let modelosAlertaStock = 0;

    arrProductos.forEach(tenis => {
        const cantidad = Number(tenis.stock) || 0;
        existenciaTotalPares += cantidad;

        // Si el calzado tiene 3 unidades o menos (como tus Adidas Samba con 1 u.)
        if (cantidad <= 3) {
            modelosAlertaStock++;
        }
    });

    // CAPTURA ÚNICAMENTE LOS TRES PÁRRAFOS NUMÉRICOS DE LAS TARJETAS EN ORDEN DE APARICIÓN
    const contenedorKPIs = document.querySelectorAll(".kpi-info p");
    
    // Al ser un array de exactamente 3 elementos, los inyectamos por su índice limpio
    if (contenedorKPIs && contenedorKPIs.length >= 3) {
        contenedorKPIs[0].innerText = totalModelos;                         // Tarjeta 1: Modelos Totales
        contenedorKPIs[1].innerText = `${existenciaTotalPares} pares`;       // Tarjeta 2: Existencia Total
        contenedorKPIs[2].innerText = `${modelosAlertaStock} modelos`;      // Tarjeta 3: Alertas de Stock
        
        // Aplicamos el estilo dinámico de alerta roja directamente al nodo correspondiente (Tarjeta 3)
        contenedorKPIs[2].style.color = modelosAlertaStock > 0 ? "#d93838" : "";
        contenedorKPIs[2].style.fontWeight = modelosAlertaStock > 0 ? "800" : "";
    }

    // Respaldo clásico por si en el futuro decides añadir IDs directo al HTML
    if (document.getElementById("kpi-modelos")) document.getElementById("kpi-modelos").innerText = totalModelos;
    if (document.getElementById("kpi-stock")) document.getElementById("kpi-stock").innerText = `${existenciaTotalPares} pares`;
    if (document.getElementById("kpi-alertas")) {
        document.getElementById("kpi-alertas").innerText = `${modelosAlertaStock} modelos`;
        document.getElementById("kpi-alertas").style.color = modelosAlertaStock > 0 ? "#d93838" : "";
    }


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
          const precioOfertaBase = Number(tenis.precio_oferta || 0);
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
                  <button onclick="window.abrirModalStock(${tenis.id}, ${stockReal}, '${nombreEscapado}', ${precioBase}, '${marcaEscapada}', '${imagenEscapada}', '${categoriaEscapada}', '${descEscapada}', ${precioOfertaBase})" style="background-color: #2196F3; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">✏️</button>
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

  // 3. CARGAR E INYECTAR USUARIOS
  fetch(`${URL_API_LOCAL}/admin/usuarios`)
    .then(res => res.json())
    .then(res => {
      const todasLasTablas = document.querySelectorAll("table tbody");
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

window.abrirModalStock = function(id, stockActual, nombreProducto, precioActual, marcaActual, imagenActual, categoriaActual, descripcionActual, precioOfertaActual) {
  const titulo = document.getElementById("modalProductoTitulo");
  
  // En lugar de usar un overlay flotante, activamos tu pestaña nativa "pane-nuevo-producto"
  if (typeof window.cambiarPestañaAdmin === 'function') {
    window.cambiarPestañaAdmin('nuevo-producto');
  } else {
    // Si tu función de pestañas se maneja de otra forma, forzamos la vista visual de tu sección
    const pane = document.getElementById("pane-nuevo-producto");
    if (pane) {
      document.querySelectorAll(".dashboard-pane").forEach(p => p.classList.remove("active"));
      pane.classList.add("active");
    }
  }

  if (!id) {
    if (titulo) titulo.innerText = "Registrar Nuevo Modelo al Catálogo";
    if (document.getElementById("modProductoId")) document.getElementById("modProductoId").value = "";
    if (document.getElementById("modNombre")) document.getElementById("modNombre").value = "";
    if (document.getElementById("modMarca")) document.getElementById("modMarca").value = "Nike";
    if (document.getElementById("modPrecio")) document.getElementById("modPrecio").value = "";
    if (document.getElementById("modPrecioOferta")) document.getElementById("modPrecioOferta").value = "0";
    if (document.getElementById("modStock")) document.getElementById("modStock").value = "";
    if (document.getElementById("modImagen")) document.getElementById("modImagen").value = "";
    if (document.getElementById("modCategoria")) document.getElementById("modCategoria").value = "Lifestyle";
    if (document.getElementById("modDescripcion")) document.getElementById("modDescripcion").value = "";
  } else {
    if (titulo) titulo.innerText = `Modificar Calzado: ${nombreProducto}`;
    if (document.getElementById("modProductoId")) document.getElementById("modProductoId").value = id;
    
    if (document.getElementById("modNombre")) document.getElementById("modNombre").value = nombreProducto;
    if (document.getElementById("modMarca")) document.getElementById("modMarca").value = marcaActual || "Nike";
    if (document.getElementById("modPrecio")) document.getElementById("modPrecio").value = precioActual;
    if (document.getElementById("modPrecioOferta")) document.getElementById("modPrecioOferta").value = precioOfertaActual || 0;
    if (document.getElementById("modStock")) document.getElementById("modStock").value = stockActual;
    if (document.getElementById("modImagen")) document.getElementById("modImagen").value = imagenActual || "";
    if (document.getElementById("modCategoria")) document.getElementById("modCategoria").value = categoriaActual || "Lifestyle";
    if (document.getElementById("modDescripcion")) document.getElementById("modDescripcion").value = descripcionActual || "";
  }
};

window.cerrarModalStock = function() {
  // Al cancelar o cerrar, te regresa automáticamente a la lista de inventario principal
  if (typeof window.cambiarPestañaAdmin === 'function') {
    window.cambiarPestañaAdmin('inventario');
  } else {
    const paneInventario = document.getElementById("pane-inventario");
    if (paneInventario) {
      document.querySelectorAll(".dashboard-pane").forEach(p => p.classList.remove("active"));
      paneInventario.classList.add("active");
    }
  }
};

window.procesarGuardarProducto = function() {
  const id = document.getElementById("modProductoId") ? document.getElementById("modProductoId").value : "";
  const sesion = JSON.parse(localStorage.getItem("usuario"));
  const adminName = sesion ? sesion.nombre : "Administrador";

  const payload = {
     nombre: document.getElementById("modNombre") ? document.getElementById("modNombre").value.trim() : "",
     marca: document.getElementById("modMarca") ? document.getElementById("modMarca").value : "Nike",
     precio: document.getElementById("modPrecio") ? parseFloat(document.getElementById("modPrecio").value) : NaN,
     precio_oferta: document.getElementById("modPrecioOferta") ? parseFloat(document.getElementById("modPrecioOferta").value) : 0,
     stock: document.getElementById("modStock") ? parseInt(document.getElementById("modStock").value, 10) : NaN,
     url_imagen: (document.getElementById("modImagen") && document.getElementById("modImagen").value.trim()) ? document.getElementById("modImagen").value.trim() : "images/nike1.jpg",
     categoria: document.getElementById("modCategoria") ? document.getElementById("modCategoria").value.trim() : "Lifestyle",
     descripcion: document.getElementById("modDescripcion") ? document.getElementById("modDescripcion").value.trim() : "",
     usuarioAdmin: adminName
  };

  console.log("Datos direccionados correctamente para enviar a Clever Cloud:", payload);

  if (!payload.nombre || isNaN(payload.precio) || payload.precio <= 0 || isNaN(payload.stock) || payload.stock < 0 || isNaN(payload.precio_oferta) || payload.precio_oferta < 0) {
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
      window.cerrarModalStock();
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
