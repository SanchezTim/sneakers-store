"use strict";

const URL_API_LOCAL = "/api";
let temporizadorInactividad;
const TIEMPO_MAXIMO_INACTIVIDAD = 15 * 60 * 1000;

function verificarRespuestaServidor(res) {
  if (res.status === 401 || res.status === 403) {
    alert("Tu sesion ha expirado o no tienes permisos suficientes.");
    window.cerrarSesionAdmin();
    throw new Error("Sesion no autorizada");
  }
  return res.json();
}

function reiniciarTemporizadorInactividad() {
  clearTimeout(temporizadorInactividad);
  temporizadorInactividad = setTimeout(() => {
    alert("Sesion cerrada por inactividad.");
    window.cerrarSesionAdmin();
  }, TIEMPO_MAXIMO_INACTIVIDAD);
}

["mousemove", "mousedown", "keypress", "scroll", "touchstart"].forEach(evento => {
  document.addEventListener(evento, reiniciarTemporizadorInactividad, true);
});

document.addEventListener("DOMContentLoaded", () => {
  fetch(`${URL_API_LOCAL}/sesion-actual`, { credentials: "include" })
    .then(res => {
      if (!res.ok) throw new Error("No autenticado");
      return res.json();
    })
    .then(data => {
      if (!data.exito || !data.usuario || data.usuario.rol !== "admin") {
        throw new Error("Acceso denegado");
      }
      localStorage.setItem("usuario", JSON.stringify(data.usuario));
      reiniciarTemporizadorInactividad();
      window.cargarDashboardCompleto();
    })
    .catch(() => {
      localStorage.removeItem("usuario");
      alert("Acceso denegado. Area restringida para administradores.");
      window.location.href = "index.html";
    });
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
      'inventario': { titulo: 'Control de Inventario', subtitulo: 'Visualiza, edita existencias y gestiona los precios del catalogo base.' },
      'usuarios': { titulo: 'Gestion de Clientes', subtitulo: 'Controla las credenciales del sistema, asigna privilegios o da de baja cuentas.' }
    };
    if (contenidos[identificadorPane]) {
      elTitulo.textContent = contenidos[identificadorPane].titulo;
      elSubtitulo.textContent = contenidos[identificadorPane].subtitulo;
    }
  }
};
window.cargarDashboardCompleto = function() {
  fetch(`${URL_API_LOCAL}/admin/productos`, { credentials: "include" })
    .then(verificarRespuestaServidor)
    .then(res => {
      const tbody = document.getElementById("tabla-admin-productos");
      if (!tbody) return;
      tbody.innerHTML = "";

      const arrProductos = res.productos || [];
      let totalModelos = arrProductos.length;
      let existenciaTotalPares = 0;
      let modelosAlertaStock = 0;

      arrProductos.forEach(tenis => {
        const cantidad = Number(tenis.stock) || 0;
        existenciaTotalPares += cantidad;
        if (cantidad <= 3) modelosAlertaStock++;
      });

      const contenedorKPIs = document.querySelectorAll(".kpi-info p");
      if (contenedorKPIs && contenedorKPIs.length >= 3) {
        contenedorKPIs[0].innerText = totalModelos;
        contenedorKPIs[1].innerText = `${existenciaTotalPares} pares`;
        contenedorKPIs[2].innerText = `${modelosAlertaStock} modelos`;
        contenedorKPIs[2].style.color = modelosAlertaStock > 0 ? "#d93838" : "";
        contenedorKPIs[2].style.fontWeight = modelosAlertaStock > 0 ? "800" : "";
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
                  <button onclick="window.abrirModalStock(${tenis.id}, ${stockReal}, '${nombreEscapado}', ${precioBase}, '${marcaEscapada}', '${imagenEscapada}', '${categoriaEscapada}', '${descEscapada}', ${precioOfertaBase})" style="background-color: #2196F3; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">Editar</button>
                  <button onclick="window.ejecutarEliminarProducto(${tenis.id}, '${nombreEscapado}')" style="background-color: #f44336; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">Eliminar</button>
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

  fetch(`${URL_API_LOCAL}/admin/movimientos`, { credentials: "include" })
    .then(verificarRespuestaServidor)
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
                <span>Transaccion</span>
                <span style="font-weight:500; font-size:11px; margin-left:auto;">${hora}</span>
              </div>
              <p style="margin:0; color:var(--ink); font-weight:500;">${String(log.descripcion)}</p>
            </div>`;
        });
      } else {
        logBox.innerHTML = `<div style="text-align:center; color:var(--muted); font-size:12px; padding:20px 0;">Sin registros historicos.</div>`;
      }
    }).catch(err => console.error("Error al mapear bitacora:", err));

  fetch(`${URL_API_LOCAL}/admin/usuarios`, { credentials: "include" })
    .then(verificarRespuestaServidor)
    .then(res => {
      const todasLasTablas = document.querySelectorAll("table tbody");
      if (!todasLasTablas || todasLasTablas.length < 2) return;

      let tbodyUsuarios = todasLasTablas[1];
      tbodyUsuarios.innerHTML = "";

      if (res.exito && res.usuarios) {
        res.usuarios.forEach(user => {
          const rolBadge = user.rol === 'admin'
            ? 'background:#fff2e9; color:var(--orange); font-weight:800; padding:2px 8px; border-radius:12px; font-size:11px;'
            : 'background:#f0efea; color:var(--muted); font-weight:600; padding:2px 8px; border-radius:12px; font-size:11px;';
          const estadoVerificado = user.verificado ? '[Verificado]' : '[Pendiente]';
          const estadoMFA = user.mfa_activo ? '2FA Activo' : '';

          tbodyUsuarios.innerHTML += `
            <tr style="border-bottom: 1px solid var(--line);">
              <td style="padding:12px 8px; color:var(--muted);">#${user.id}</td>
              <td style="padding:12px 8px; font-weight:700; color:var(--ink);">${String(user.nombre)} <small style="color:#666;">${estadoVerificado}</small></td>
              <td style="padding:12px 8px; font-weight:500;">${String(user.email)} <small style="color:#34835c; font-weight:700;">${estadoMFA}</small></td>
              <td style="padding:12px 8px;"><span style="${rolBadge}">${String(user.rol).toUpperCase()}</span></td>
              <td style="padding:12px 8px; text-align:center;">
                <button onclick="window.abrirModalRol(${user.id}, '${String(user.rol)}', '${String(user.nombre).replace(/'/g, "\\'")}')" style="background:#eee; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.8rem;">Rol</button>
                <button onclick="window.ejecutarEliminarUsuario(${user.id}, '${String(user.nombre).replace(/'/g, "\\'")}')" style="background:#f44336; color:white; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.8rem; margin-left:6px;">Eliminar</button>
              </td>
            </tr>`;
        });
      }
    }).catch(err => console.error("Error al descargar usuarios:", err));
};
window.configurarMFAAdmin = async function() {
  try {
    const res = await fetch(`${URL_API_LOCAL}/usuarios/mfa/generar`, {
      method: "POST",
      credentials: "include"
    });
    const data = await verificarRespuestaServidor(res);
    if (!data.exito) return alert(data.mensaje);

    const ventana = window.open("", "Configurar 2FA", "width=380,height=460");
    ventana.document.write(`
      <div style="font-family:sans-serif; text-align:center; padding:20px;">
        <h3>Autenticacion en Dos Pasos</h3>
        <p style="font-size:13px; color:#555;">Escanea este codigo QR con Google Authenticator:</p>
        <img src="${data.qrCode}" style="width:200px; height:200px; margin:10px auto;">
        <p style="font-size:12px; color:#777;">Despues cierra esta ventana e ingresa el codigo de 6 digitos en la pantalla principal.</p>
      </div>
    `);

    setTimeout(async () => {
      const codigo = prompt("Ingresa el codigo de 6 digitos que aparece en tu aplicacion autenticadora:");
      if (!codigo) return;
      const resAct = await fetch(`${URL_API_LOCAL}/usuarios/mfa/activar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ codigo: codigo.trim() })
      });
      const dataAct = await resAct.json();
      alert(dataAct.mensaje);
      if (dataAct.exito) window.cargarDashboardCompleto();
    }, 1000);
  } catch (err) {
    console.error("Error al configurar 2FA:", err);
  }
};

window.abrirModalStock = function(id, stockActual, nombreProducto, precioActual, marcaActual, imagenActual, categoriaActual, descripcionActual, precioOfertaActual) {
  const titulo = document.getElementById("modalProductoTitulo");

  if (typeof window.cambiarPestañaAdmin === 'function') {
    window.cambiarPestañaAdmin('nuevo-producto');
  } else {
    const pane = document.getElementById("pane-nuevo-producto");
    if (pane) {
      document.querySelectorAll(".dashboard-pane").forEach(p => p.classList.remove("active"));
      pane.classList.add("active");
    }
  }

  if (!id) {
    if (titulo) titulo.innerText = "Registrar Nuevo Modelo al Catalogo";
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

  const payload = {
    nombre: document.getElementById("modNombre") ? document.getElementById("modNombre").value.trim() : "",
    marca: document.getElementById("modMarca") ? document.getElementById("modMarca").value : "Nike",
    precio: document.getElementById("modPrecio") ? parseFloat(document.getElementById("modPrecio").value) : NaN,
    precio_oferta: document.getElementById("modPrecioOferta") ? parseFloat(document.getElementById("modPrecioOferta").value) : 0,
    stock: document.getElementById("modStock") ? parseInt(document.getElementById("modStock").value, 10) : NaN,
    url_imagen: (document.getElementById("modImagen") && document.getElementById("modImagen").value.trim()) ? document.getElementById("modImagen").value.trim() : "images/nike1.jpg",
    categoria: document.getElementById("modCategoria") ? document.getElementById("modCategoria").value.trim() : "Lifestyle",
    descripcion: document.getElementById("modDescripcion") ? document.getElementById("modDescripcion").value.trim() : ""
  };

  if (!payload.nombre || isNaN(payload.precio) || payload.precio <= 0 || isNaN(payload.stock) || payload.stock < 0 || isNaN(payload.precio_oferta) || payload.precio_oferta < 0) {
    return alert("Por favor, llena todos los campos con valores validos.");
  }

  const url = id ? `${URL_API_LOCAL}/admin/productos/${id}` : `${URL_API_LOCAL}/admin/productos`;
  const metodo = id ? 'PUT' : 'POST';

  fetch(url, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload)
  })
  .then(verificarRespuestaServidor)
  .then(data => {
    if (data.exito) {
      alert(id ? "Cambios guardados correctamente." : "Nuevo calzado registrado al catalogo.");
      window.cerrarModalStock();
      if (window.cambiarPestañaAdmin) window.cambiarPestañaAdmin('inventario');
      window.cargarDashboardCompleto();
    } else {
      alert(`Error al guardar: ${data.mensaje}`);
    }
  })
  .catch(() => alert("Error de red al conectar con el servidor."));
};

window.ejecutarEliminarProducto = function(id, nombre) {
  if (confirm(`Deseas eliminar permanentemente el modelo "${nombre}" del catalogo?`)) {
    fetch(`${URL_API_LOCAL}/admin/productos/${id}`, {
      method: 'DELETE',
      credentials: "include"
    })
    .then(verificarRespuestaServidor)
    .then(data => {
      if (data.exito) {
        alert("Producto eliminado de la base de datos.");
        window.cargarDashboardCompleto();
      } else {
        alert(`Error: ${data.mensaje}`);
      }
    })
    .catch(err => console.error("Error en peticion DELETE:", err));
  }
};

window.ejecutarEliminarUsuario = function(id, nombre) {
  if (confirm(`Deseas eliminar permanentemente la cuenta de "${nombre}"?`)) {
    fetch(`${URL_API_LOCAL}/admin/usuarios/${id}`, {
      method: 'DELETE',
      credentials: "include"
    })
    .then(verificarRespuestaServidor)
    .then(data => {
      if (data.exito) {
        alert("Cuenta eliminada con exito.");
        window.cargarDashboardCompleto();
      } else {
        alert(`Error: ${data.mensaje}`);
      }
    })
    .catch(() => alert("Error de red al eliminar el usuario."));
  }
};

window.abrirModalRol = function(id, rolActual, nombreUsuario) {
  const overlay = document.getElementById("modalRolOverlay");
  const txtUsuario = document.getElementById("modalRolInputTitle");
  const selectRol = document.getElementById("modalRolSelect");
  const inputId = document.getElementById("modalRolInputId");
  if (!overlay || !txtUsuario || !selectRol || !inputId) return;
  txtUsuario.textContent = nombreUsuario;
  selectRol.value = rolActual;
  inputId.value = id;
  overlay.style.display = "flex";
};

window.cerrarModalRol = function() {
  document.getElementById("modalRolOverlay").style.display = "none";
};

window.procesarGuardarRol = function() {
  const id = document.getElementById("modalRolInputId").value;
  const nuevoRol = document.getElementById("modalRolSelect").value;

  fetch(`${URL_API_LOCAL}/admin/usuarios/rol`, {
    method: 'PUT',
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ id: id, nuevoRol: nuevoRol })
  })
  .then(verificarRespuestaServidor)
  .then(data => {
    if (data.exito) {
      window.cerrarModalRol();
      window.cargarDashboardCompleto();
    } else {
      alert(`Error: ${data.mensaje}`);
    }
  })
  .catch(() => alert("Error de red al cambiar los privilegios."));
};

window.cerrarSesionAdmin = function() {
  fetch(`${URL_API_LOCAL}/logout`, { method: "POST", credentials: "include" })
    .finally(() => {
      localStorage.removeItem("usuario");
      window.location.href = "index.html";
    });
};
