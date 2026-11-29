"use strict";

const API_URL = "/api";
let temporizadorInactividadCliente;
const TIEMPO_INACTIVIDAD_CLIENTE = 30 * 60 * 1000;

const PRODUCTOS_INICIALES = [
  { id: 1, nombre: "Adidas Street Flex", precio: 2100, imagen: "images/adidas1.jpg", categoria: "Lifestyle", descripcion: "Amortiguacion comoda para tu ritmo diario.", etiqueta: "MAS VENDIDO" },
  { id: 2, nombre: "Jordan Street One", precio: 3200, imagen: "images/jordan_one.jpg", categoria: "Lifestyle", descripcion: "Un clasico urbano con mucha personalidad.", etiqueta: "FAVORITO" },
  { id: 3, nombre: "Nike Air Max Pulse", precio: 2500, imagen: "images/Nike air max.jpg", categoria: "Running", descripcion: "Estilo retro iconico con el soporte del manana.", etiqueta: "NUEVO" },
  { id: 4, nombre: "Nike Pulse Red", precio: 2400, imagen: "images/nike_pulse.jpg", categoria: "Running", descripcion: "Energia pura y ligereza en cada pisada.", etiqueta: "NUEVO" },
  { id: 5, nombre: "Nike Revolution Volt", precio: 1900, imagen: "images/nike_revolution.jpg", categoria: "Running", descripcion: "Ligereza y soporte para sumar kilometros.", etiqueta: "NUEVO" },
  { id: 6, nombre: "Nike Revolution Runner", precio: 1900, imagen: "images/nike1.jpg", categoria: "Running", descripcion: "Disenado para dominar la pista o el asfalto.", etiqueta: "Lifestyle" },
  { id: 7, nombre: "Nike Court Classic", precio: 1800, imagen: "images/nike2.jpg", categoria: "Training", descripcion: "Diseno clasico para la cancha y la calle.", etiqueta: "Clasico" },
  { id: 8, nombre: "Puma Caracal White", precio: 2200, imagen: "images/puma.jpg", categoria: "Lifestyle", descripcion: "Limpio, atemporal y sumamente versatil.", etiqueta: "Favorito" },
  { id: 9, nombre: "Puma Flex Black", precio: 2150, imagen: "images/puma_flex.jpg", categoria: "Lifestyle", descripcion: "Contraste audaz para un look urbano unico.", etiqueta: "NUEVO" },
  { id: 10, nombre: "Adidas Jabbar DDMLM", precio: 2800, precio_oferta: 2400, imagen: "images/banner_temporada.jpg", categoria: "Lifestyle", descripcion: "Edicion especial que rinde homenaje a la tradicion del Dia de Muertos.", etiqueta: "NUEVO" }
];

const leerJSON = (clave, alternativa) => {
  try { const valor = JSON.parse(localStorage.getItem(clave)); return valor ?? alternativa; }
  catch { return alternativa; }
};

function escribirJSON(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true; }
  catch { return false; }
}

function reiniciarInactividadCliente() {
  const sesion = leerJSON("usuario", null);
  if (!sesion) return;
  clearTimeout(temporizadorInactividadCliente);
  temporizadorInactividadCliente = setTimeout(() => {
    ejecutarCerrarSesionCliente();
    Swal.fire('Sesion Expirada', 'Tu sesion se cerro por inactividad.', 'info');
  }, TIEMPO_INACTIVIDAD_CLIENTE);
}

["mousemove", "mousedown", "keypress", "scroll", "touchstart"].forEach(ev => {
  document.addEventListener(ev, reiniciarInactividadCliente, true);
});

let productos = [];
let carrito = leerJSON("carrito", []);
let usuario = leerJSON("usuario", null);
let terminoBusqueda = "";
let ordenarPor = "featured";

const escapar = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "'" })[c]);
const precioMXN = valor => Number(valor || 0).toLocaleString("es-MX");

function cambiarVista(vista) {
  document.querySelectorAll(".view").forEach(seccion => {
    if (seccion.id === vista) {
      seccion.style.display = "block";
      seccion.hidden = false;
    } else {
      seccion.style.display = "none";
      seccion.hidden = true;
    }
  });
  if (vista === "productos") mostrarProductos();
  if (vista === "carrito") verCarrito();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function crearTarjeta(p) {
  const precioOriginal = Number(p.precio || 0);
  const precioDescuento = Number(p.precio_oferta || 0);
  const tieneDescuento = precioDescuento > 0 && precioDescuento < precioOriginal;

  let contenedorPrecioHTML = `<span class="price">$${precioMXN(precioOriginal)} <small>MXN</small></span>`;
  let etiquetaOfertaHTML = escapar(p.etiqueta || "DISPONIBLE");

  if (tieneDescuento) {
    contenedorPrecioHTML = `
      <span class="price-old" style="text-decoration: line-through; color: #d93838; font-size: 0.85rem; margin-right: 8px;">$${precioMXN(precioOriginal)}</span>
      <span class="price" style="font-weight: 800; color: #111;">$${precioMXN(precioDescuento)} <small>MXN</small></span>
    `;
    etiquetaOfertaHTML = "OFERTA";
  }

  return `
    <article class="product-card">
      <div class="product-image">
        <img src="${escapar(p.url_imagen || p.imagen)}" alt="${escapar(p.nombre)}" onerror="this.style.opacity='.12'">
        <span class="product-tag">${etiquetaOfertaHTML}</span>
      </div>
      <div class="product-info">
        <span class="product-category">${escapar(p.categoria || "Lifestyle")}</span>
        <h3>${escapar(p.nombre)}</h3>
        <p class="product-description">${escapar(p.descripcion)}</p>
        <div class="product-bottom-store">
          <div style="display:flex; flex-direction:column;">${contenedorPrecioHTML}</div>
          <button class="btn-add-to-cart" onclick="agregar(${Number(p.id)})">Agregar al carrito</button>
        </div>
      </div>
    </article>
  `;
}

function filtrarProductos() {
  let resultado = productos.filter(p => `${p.nombre} ${p.categoria}`.toLowerCase().includes(terminoBusqueda.toLowerCase()));
  if (ordenarPor === "low") resultado.sort((a, b) => Number(a.precio) - Number(b.precio));
  if (ordenarPor === "high") resultado.sort((a, b) => Number(b.precio) - Number(a.precio));
  if (ordenarPor === "name") resultado.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return resultado;
}

function mostrarProductos() {
  const contenedor = document.getElementById("listaProductos");
  if (!contenedor) return;
  const items = filtrarProductos();
  contenedor.innerHTML = items.length ? items.map(crearTarjeta).join("") : `<div class="empty-state">No se encontraron modelos.</div>`;
  const cuenta = document.getElementById("resultCount");
  if (cuenta) cuenta.textContent = `${items.length} modelos`;
  const tituloPrincipal = document.getElementById("titulo-catalogo-tienda");
  if (tituloPrincipal) tituloPrincipal.textContent = `Nuestro Catalogo (${items.length} modelos)`;
}

function buscar(texto) { terminoBusqueda = texto.trim(); mostrarProductos(); }
function ordenarProductos(valor) { ordenarPor = valor; mostrarProductos(); }

function agregar(id) {
  const producto = productos.find(p => Number(p.id) === Number(id));
  if (!producto) return;
  const existente = carrito.find(item => Number(item.id) === Number(id));
  if (existente) existente.cantidad = Number(existente.cantidad) + 1;
  else carrito.push({ ...producto, cantidad: 1 });
  escribirJSON("carrito", carrito);
  actualizarContadorCarrito();
  window.mostrarToastNotificacion(`${producto.nombre} agregado al carrito`);
}

function actualizarContadorCarrito() {
  const total = carrito.reduce((suma, p) => suma + Number(p.cantidad || 1), 0);
  const badge = document.getElementById("cartCount");
  if (badge) badge.textContent = total;
}

function eliminarDelCarrito(id) {
  const idx = carrito.findIndex(item => Number(item.id) === Number(id));
  if (idx > -1) {
    if (carrito[idx].cantidad > 1) carrito[idx].cantidad -= 1;
    else carrito.splice(idx, 1);
    escribirJSON("carrito", carrito);
    verCarrito();
    actualizarContadorCarrito();
  }
}

function verCarrito() {
  const lista = document.getElementById("listaCarrito");
  if (!lista) return;
  if (!carrito.length) {
    lista.innerHTML = `
      <li class="empty-cart-premium">
        <h3>Tu carrito esta vacio</h3>
        <p>Aun no has agregado ningun par de sneakers a tu coleccion.</p>
        <button class="btn-empty-explore" onclick="cambiarVista('productos')">Explorar Catalogo</button>
      </li>`;
    const res = document.getElementById("resumenCarrito");
    if (res) res.style.display = "none";
  } else {
    const res = document.getElementById("resumenCarrito");
    if (res) res.style.display = "block";
    lista.innerHTML = carrito.map(p => `
      <li class="cart-item">
        <div style="display: flex; align-items: center; gap: 16px;">
          <img src="${escapar(p.url_imagen || p.imagen)}" style="width: 64px; height: 64px; object-fit: cover; border-radius: 8px;">
          <div><strong>${escapar(p.nombre)}</strong><br><small>$${precioMXN(p.precio_oferta && p.precio_oferta > 0 ? p.precio_oferta : p.precio)} MXN</small></div>
        </div>
        <div>
          <span>Cant: <b>${p.cantidad}</b></span>
          <button onclick="eliminarDelCarrito(${p.id})" style="color:#d93838; background:none; border:none; margin-left:12px; font-weight:700; cursor:pointer;">Quitar</button>
        </div>
      </li>`).join("");

    const subtotal = carrito.reduce((suma, p) => {
      const precioEfectivo = p.precio_oferta && p.precio_oferta > 0 ? p.precio_oferta : p.precio;
      return suma + (precioEfectivo * p.cantidad);
    }, 0);
    const envio = subtotal >= 4500 ? 0 : 250;
    const total = subtotal + envio;

    const destinoResumen = document.getElementById("resumenCarrito");
    if (destinoResumen) {
      destinoResumen.style.display = "flex";
      destinoResumen.style.flexDirection = "column";
      destinoResumen.style.gap = "15px";
      destinoResumen.style.width = "100%";
      destinoResumen.style.boxSizing = "border-box";
      destinoResumen.style.padding = "20px";

      destinoResumen.innerHTML = `<h3>Resumen de compra</h3>
        <div class='summary-row' style='display:flex; justify-content:space-between; width:100%;'><span>Subtotal</span><span>$${precioMXN(subtotal)} MXN</span></div>
        <div class='summary-row' style='display:flex; justify-content:space-between; width:100%;'><span>Envio</span><span>${envio === 0 ? "Gratis" : "$" + precioMXN(envio)}</span></div>
        <hr style='width:100%; margin: 5px 0;'>
        <div class='summary-row total-row' style='display:flex; justify-content:space-between; width:100%; font-weight:800; font-size:18px;'><span>Total</span><span>$${precioMXN(total)} MXN</span></div>
        <button class='btn-checkout' onclick='procesarPago()' style='width:100% !important; display:block !important; background:#f36b21; color:white; border:none; padding:14px; border-radius:8px; font-weight:700; font-size:14px; margin-top:10px; cursor:pointer;'>Proceder al pago</button>`;
    }
  }
}
async function enviarPeticionLogin(email, password, codigoMFA = null, captchaToken = "") {
  try {
    const res = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password, codigoMFA, captchaToken })
    });
    const data = await res.json();

    if (data.requiereMFA) {
      const { value: codigoIngresado } = await Swal.fire({
        title: 'Verificacion en Dos Pasos (2FA)',
        text: data.mensaje || 'Ingresa el codigo de 6 digitos de tu aplicacion autenticadora:',
        input: 'text',
        inputAttributes: { maxlength: 6, autocapitalize: 'off', autocorrect: 'off' },
        showCancelButton: true,
        confirmButtonText: 'Verificar',
        confirmButtonColor: '#f36b21'
      });
      if (codigoIngresado) {
        return enviarPeticionLogin(email, password, codigoIngresado.trim(), captchaToken);
      }
      return;
    }

    if (data.exito) {
      const datosSesion = { nombre: data.nombre, email: data.email, rol: data.rol };
      escribirJSON("usuario", datosSesion);
      usuario = datosSesion;
      reiniciarInactividadCliente();
      window.mostrarToastNotificacion(`Bienvenido, ${data.nombre}`);
      actualizarNavbarSesion(data.nombre, data.rol);
      setTimeout(() => { window.location.href = data.rol === "admin" ? "admin.html" : "index.html"; }, 900);
    } else {
      if (typeof grecaptcha !== "undefined") grecaptcha.reset();
      Swal.fire({ title: 'Acceso Denegado', text: data.mensaje || 'Credenciales incorrectas.', icon: 'error', confirmButtonColor: '#20201e' });
    }
  } catch {
    if (typeof grecaptcha !== "undefined") grecaptcha.reset();
    Swal.fire({ title: 'Error de Servidor', text: 'No se pudo conectar con el servidor.', icon: 'error', confirmButtonColor: '#20201e' });
  }
}

function procesarLoginForm(event) {
  event.preventDefault();
  const email = document.getElementById("loginUsername")?.value.trim();
  const password = document.getElementById("loginPassword")?.value;
  let captchaResponse = "";

  if (typeof grecaptcha !== "undefined") {
    captchaResponse = grecaptcha.getResponse();
    if (captchaResponse.length === 0) {
      Swal.fire({
        title: 'Verificación requerida',
        text: 'Por favor, marca la casilla "No soy un robot".',
        icon: 'warning'
      });
      return;
    }
  } else {
    console.warn("El script de reCAPTCHA no cargó. Revisa tu conexión o bloqueador de anuncios.");
  }

  enviarPeticionLogin(email, password, null, captchaResponse);
}


window.configurarMFAUsuario = async function() {
  try {
    const res = await fetch(`${API_URL}/usuarios/mfa/generar`, {
      method: 'POST',
      credentials: 'include'
    });
    const data = await res.json();
    if (!data.exito) return Swal.fire('Error', data.mensaje, 'error');

    const { value: codigo } = await Swal.fire({
      title: 'Configurar Google Authenticator',
      html: `<p style="font-size:13px;">1. Escanea este codigo QR con tu app autenticadora.<br>2. Ingresa el codigo de 6 digitos generado:</p>
             <img src="${data.qrCode}" style="width:180px; height:180px; margin:10px auto; display:block;">`,
      input: 'text',
      inputPlaceholder: '000000',
      inputAttributes: { maxlength: 6 },
      showCancelButton: true,
      confirmButtonText: 'Activar 2FA',
      confirmButtonColor: '#34835c'
    });

    if (codigo) {
      const resAct = await fetch(`${API_URL}/usuarios/mfa/activar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ codigo: codigo.trim() })
      });
      const dataAct = await resAct.json();
      if (dataAct.exito) {
        Swal.fire('Activado', dataAct.mensaje, 'success');
      } else {
        Swal.fire('Error', dataAct.mensaje, 'error');
      }
    }
  } catch {
    Swal.fire('Error', 'No se pudo conectar con el servidor.', 'error');
  }
};

window.mostrarToastNotificacion = function(mensaje) {
  const toast = document.getElementById("toast-notificacion-global");
  const texto = document.getElementById("toast-notificacion-texto");
  if (!toast || !texto) return;
  texto.textContent = mensaje;
  toast.style.transform = "translateY(0)";
  toast.style.opacity = "1";
  setTimeout(() => { toast.style.transform = "translateY(-50px)"; toast.style.opacity = "0"; }, 3000);
};

function actualizarNavbarSesion(nombreUsuario, rolUsuario) {
  const loginBtn = document.getElementById("menuLoginBtn");
  if (loginBtn) {
    if (rolUsuario === "admin") {
      loginBtn.textContent = "Panel Admin";
      loginBtn.style.color = "var(--orange-dark)";
      loginBtn.onclick = () => { window.location.href = "admin.html"; };
    } else {
      loginBtn.textContent = `Mi Cuenta (${nombreUsuario})`;
      loginBtn.style.color = "var(--orange-dark)";
      loginBtn.onclick = () => window.mostrarVistaMiCuenta();
    }

    const navContenedor = loginBtn.parentElement;
    if (navContenedor && !document.getElementById("menuCerrarSesionBtn")) {
      const btnSalir = document.createElement("button");
      btnSalir.id = "menuCerrarSesionBtn";
      btnSalir.className = "nav-btn";
      btnSalir.textContent = "Salir";
      btnSalir.style.cssText = "margin-left:12px; background:none; border:none; cursor:pointer; font-weight:700;";
      btnSalir.setAttribute("onclick", "ejecutarCerrarSesionCliente()");
      navContenedor.appendChild(btnSalir);
    }
  }
}

function ejecutarCerrarSesionCliente() {
  clearTimeout(temporizadorInactividadCliente);
  fetch(`${API_URL}/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
  localStorage.removeItem("usuario");
  localStorage.removeItem("carrito");
  usuario = null;
  carrito = [];

  const loginBtn = document.getElementById("menuLoginBtn");
  if (loginBtn) {
    loginBtn.textContent = "Iniciar Sesion";
    loginBtn.style.color = "";
    loginBtn.setAttribute("onclick", "cambiarVista('login')");
  }
  const btnExtra = document.getElementById("menuCerrarSesionBtn");
  if (btnExtra) btnExtra.remove();

  actualizarContadorCarrito();
  cambiarVista("inicio");
}

function mostrarVistaMiCuenta() {
  const sesion = leerJSON("usuario", null);
  if (!sesion) return cambiarVista("login");
  const elNombre = document.getElementById("perfil-cliente-nombre");
  const elEmail = document.getElementById("perfil-cliente-email");
  if (elNombre) elNombre.value = sesion.nombre || "Cliente";
  if (elEmail) elEmail.value = sesion.email || "";

  const formPerfil = document.getElementById("form-perfil-cliente");
  if (formPerfil && !document.getElementById("btnActivarMFAPerfil")) {
    const btnMFA = document.createElement("button");
    btnMFA.type = "button";
    btnMFA.id = "btnActivarMFAPerfil";
    btnMFA.textContent = "Configurar Autenticacion en 2 Pasos (2FA)";
    btnMFA.style.cssText = "margin-top:12px; width:100%; padding:12px; background:#20201e; color:white; border:none; border-radius:8px; font-weight:700; cursor:pointer;";
    btnMFA.onclick = window.configurarMFAUsuario;
    formPerfil.appendChild(btnMFA);
  }

  cambiarVista("mi-cuenta");
}
function procesarActualizarContrasena(event) {
  event.preventDefault();
  const pass = document.getElementById("perfil-cliente-pass").value;
  const passConf = document.getElementById("perfil-cliente-pass-conf").value;

  if (pass.length < 8) {
    return Swal.fire({ title: 'Contrasena Corta', text: 'Debe tener al menos 8 caracteres.', icon: 'warning', confirmButtonColor: '#20201e' });
  }
  if (pass !== passConf) {
    return Swal.fire({ title: 'Validacion Fallida', text: 'Las contrasenas no coinciden.', icon: 'warning', confirmButtonColor: '#20201e' });
  }

  fetch(`${API_URL}/usuarios/password`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ nuevaPassword: pass })
  })
  .then(res => res.json()).then(data => {
    if (data.exito) {
      Swal.fire({ title: 'Actualizada', text: 'Tu nueva contrasena ha sido guardada.', icon: 'success', confirmButtonColor: '#e05320' });
      document.getElementById("form-perfil-cliente").reset();
      cambiarVista("productos");
    } else {
      Swal.fire({ title: 'Error', text: data.mensaje || 'No se pudo actualizar.', icon: 'error', confirmButtonColor: '#20201e' });
    }
  }).catch(() => Swal.fire({ title: 'Error de Red', text: 'Fallo de comunicacion con el servidor.', icon: 'error', confirmButtonColor: '#20201e' }));
}

function procesarRegistroForm(event) {
  event.preventDefault();
  const nombre = document.getElementById("registroNombre")?.value.trim();
  const email = document.getElementById("registroEmail")?.value.trim();
  const password = document.getElementById("registroPassword")?.value;

  if (password.length < 8) {
    return Swal.fire({ title: 'Contrasena Corta', text: 'Usa al menos 8 caracteres.', icon: 'warning', confirmButtonColor: '#20201e' });
  }

  fetch(`${API_URL}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre, email, password })
  })
  .then(res => res.json()).then(data => {
    if (data.exito) {
      Swal.fire({
        title: 'Verifica tu Correo',
        text: data.mensaje || 'Revisa tu bandeja de entrada para activar tu cuenta.',
        icon: 'success',
        confirmButtonColor: '#e05320'
      }).then(() => { cambiarVista("login"); });
    } else {
      Swal.fire({ title: 'Aviso', text: data.mensaje || 'Error en el registro.', icon: 'warning', confirmButtonColor: '#20201e' });
    }
  }).catch(() => Swal.fire({ title: 'Error de Red', text: 'Fallo de comunicacion con el servidor.', icon: 'error', confirmButtonColor: '#20201e' }));
}

window.formatearNumeroTarjeta = function(input) {
  let digitos = input.value.replace(/\D/g, '').substring(0, 16);
  const badge = document.getElementById("badgeTipoTarjeta");
  if (badge) {
    if (digitos.startsWith("4")) badge.textContent = "VISA";
    else if (/^5[1-5]/.test(digitos)) badge.textContent = "MASTERCARD";
    else if (/^3/.test(digitos)) badge.textContent = "AMEX";
    else badge.textContent = "TARJETA";
  }
  input.value = digitos.replace(/(\d{4})(?=\d)/g, '$1 ');
};

window.formatearExpiracionTarjeta = function(input) {
  let val = input.value.replace(/\D/g, '').substring(0, 4);
  if (val.length >= 3) {
    input.value = val.substring(0, 2) + '/' + val.substring(2, 4);
  } else {
    input.value = val;
  }
};
function procesarPago() {
  if (!carrito.length) {
    return Swal.fire({ title: 'Carrito Vacio', text: 'Agrega modelos antes de pagar.', icon: 'info', confirmButtonColor: '#20201e' });
  }

  const sesion = leerJSON("usuario", null);
  if (!sesion) {
    return Swal.fire({
      title: 'Inicia Sesion',
      text: 'Debes iniciar sesion para completar tu compra.',
      icon: 'info',
      confirmButtonText: 'Ir a Iniciar Sesion',
      confirmButtonColor: '#f36b21'
    }).then(() => cambiarVista("login"));
  }

  cambiarVista("checkout");
  const f = new Date();
  const txtFecha = document.getElementById("ticketFecha");
  if (txtFecha) txtFecha.textContent = `Fecha: ${f.toLocaleDateString()} | Hora: ${f.toLocaleTimeString()}`;
  let htmlStr = "", sub = 0;
  carrito.forEach(i => {
    const precioEfectivo = i.precio_oferta && i.precio_oferta > 0 ? i.precio_oferta : i.precio;
    htmlStr += `<div style="display:flex; justify-content:space-between;"><span>${i.cantidad}x ${i.nombre}</span><span>$${(precioEfectivo * i.cantidad).toLocaleString()} MXN</span></div>`;
    sub += precioEfectivo * i.cantidad;
  });
  const env = sub >= 4500 ? 0 : 250;
  htmlStr += `<div style="display:flex; justify-content:space-between; font-size:11px; color:#555;"><span>+ Envio</span><span>$${env} MXN</span></div>`;
  const list = document.getElementById("ticketProductosListado");
  if (list) list.innerHTML = htmlStr;
  const tot = document.getElementById("ticketTotalMonto");
  if (tot) tot.textContent = `$${(sub + env).toLocaleString()} MXN`;
}

function procesarPagoFinal(event) {
  event.preventDefault();
  if (!carrito || carrito.length === 0) {
    return Swal.fire('Carrito Vacio', 'No hay productos para procesar.', 'warning');
  }

  const numTarjeta = (document.getElementById("pagoNumeroTarjeta")?.value || "").replace(/\s/g, '');
  const exp = document.getElementById("pagoExpiracion")?.value || "";
  const cvv = document.getElementById("pagoCVV")?.value || "";

  if (numTarjeta && numTarjeta.length < 15) {
    return Swal.fire('Tarjeta Invalida', 'Ingresa los 16 digitos de la tarjeta.', 'warning');
  }
  if (exp && !/^(0[1-9]|1[0-2])\/\d{2}$/.test(exp)) {
    return Swal.fire('Fecha Invalida', 'El vencimiento debe tener formato MM/AA.', 'warning');
  }
  if (cvv && cvv.length < 3) {
    return Swal.fire('CVV Invalido', 'Ingresa los 3 digitos de seguridad.', 'warning');
  }

  Swal.fire({
    title: 'Procesando Orden...',
    text: 'Verificando inventario y generando comprobante.',
    allowOutsideClick: false,
    didOpen: () => { Swal.showLoading(); }
  });

  fetch(`${API_URL}/productos/procesar-compra`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ productosComprados: carrito })
  })
  .then(async res => {
    const data = await res.json();
    if (!res.ok) throw new Error(data.mensaje || "Error en la compra");
    return data;
  })
  .then(data => {
    if (data.exito) {
      carrito = [];
      escribirJSON("carrito", []);
      actualizarContadorCarrito();
      Swal.close();

      const element = document.getElementById("ticketImprimible");
      if (element && typeof html2pdf !== "undefined") {
        html2pdf()
          .set({ margin: 12, filename: 'Ticket_SneakersStore.pdf', jsPDF: { format: 'a4' } })
          .from(element)
          .save()
          .then(() => { cambiarVista("compraExitosa"); });
      } else {
        cambiarVista("compraExitosa");
      }
    }
  })
  .catch(err => {
    Swal.close();
    Swal.fire('Error en la Compra', err.message || 'No se pudo procesar el pago.', 'error');
  });
}

function descargarCatalogoServidor() {
  fetch(`${API_URL}/productos`)
    .then(res => res.json())
    .then(data => {
      if (!data || data.length === 0) {
        productos = PRODUCTOS_INICIALES;
      } else {
        productos = data;
        escribirJSON("productos", data);
      }
      mostrarProductos();
    })
    .catch(() => {
      productos = PRODUCTOS_INICIALES;
      mostrarProductos();
    });
}

function alternarChatbot() {
  const ch = document.getElementById("chatbotWindow");
  if (ch) ch.style.display = ch.style.display === "flex" ? "none" : "flex";
}

function responderChatbot(opc) {
  const box = document.getElementById("chatRespuestasContenedor");
  if (!box) return;
  box.innerHTML += `<div class="chat-msg user"><p>${escapar(opc)}</p></div>`;

  const t = opc.toLowerCase();
  let r = "";

  const coincidencias = productos.filter(p =>
    t.includes(p.nombre.toLowerCase()) ||
    (p.marca && t.includes(p.marca.toLowerCase()) && (t.includes("precio") || t.includes("cuest") || t.includes("tien") || t.includes("model")))
  );

  if (coincidencias.length > 0 && !t.includes("horario") && !t.includes("envio")) {
    const listaEncontrada = coincidencias.slice(0, 3).map(p => {
      const precioFinal = p.precio_oferta > 0 ? p.precio_oferta : p.precio;
      return `${p.nombre} ($${precioMXN(precioFinal)} MXN)`;
    }).join(", ");
    r = `Encontre estos modelos disponibles en catalogo: ${listaEncontrada}. Puedes agregarlos desde la seccion Catalogo.`;
  } else if (t.includes("oferta") || t.includes("descuento") || t.includes("promocion")) {
    const ofertas = productos.filter(p => Number(p.precio_oferta) > 0);
    if (ofertas.length > 0) {
      r = "Modelos con descuento activo: " + ofertas.map(o => `${o.nombre} a $${precioMXN(o.precio_oferta)} MXN`).join(", ") + ".";
    } else {
      r = "Por el momento tenemos envio gratis en compras mayores a $4,500 MXN y 3 o 6 meses sin intereses.";
    }
  } else if (t.includes("talla") || t.includes("numero") || t.includes("medida")) {
    r = "Manejamos tallas desde 23 MX hasta 30 MX en la mayoria de nuestros modelos.";
  } else if (t.includes("pago") || t.includes("tarjeta") || t.includes("meses")) {
    r = "Aceptamos tarjetas Visa, Mastercard y American Express con opcion a 3 y 6 meses sin intereses.";
  } else if (t.includes("horario") || t.includes("hora")) {
    r = "Nuestro horario de atencion es de Lunes a Viernes de 9:00 AM a 6:00 PM.";
  } else if (t.includes("tiemp") || t.includes("costo") || t.includes("envi")) {
    r = "El envio tarda de 2 a 5 dias habiles. Es gratis en compras mayores a $4,500 MXN; de lo contrario cuesta $250 MXN.";
  } else if (t.includes("cambio") || t.includes("devolu")) {
    r = "Cuentas con 15 dias naturales para solicitar cambios de talla sin costo adicional.";
  } else if (t.includes("original")) {
    r = "Todos nuestros pares son 100% originales procedentes de distribuidores autorizados.";
  } else if (t.includes("estado") || t.includes("pedido")) {
    r = "Puedes rastrear tu envio con el numero de guia generado en tu comprobante de compra.";
  } else if (t.includes("asesor") || t.includes("humano")) {
    r = "Transfiriendo con un asesor. Tiempo estimado de espera: 3 minutos.";
  } else {
    r = "Puedo ayudarte con precios de modelos (ej. Nike, Jordan, Adidas), ofertas, tallas, tiempos de envio o devoluciones.";
  }

  setTimeout(() => {
    box.innerHTML += `<div class="chat-msg bot"><p>${r}</p></div>`;
    box.scrollTop = box.scrollHeight;
  }, 250);
}

function enviarMensajeManual() {
  const campo = document.getElementById("chatUsuarioInput");
  if (!campo) return;
  const texto = campo.value.trim();
  if (texto === "") return;
  responderChatbot(texto);
  campo.value = "";
}
window.alternarVisibilidadPassword = function(inputId, boton) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const svgOjoAbierto = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
  const svgOjoCerrado = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';

  if (input.type === "password") {
    input.type = "text";
    boton.innerHTML = svgOjoCerrado;
  } else {
    input.type = "password";
    boton.innerHTML = svgOjoAbierto;
  }
};


Object.assign(window, {
  responderChatbot, enviarMensajeManual, cambiarVista, buscar, ordenarProductos,
  agregar, eliminarDelCarrito, procesarLoginForm, procesarRegistroForm,
  procesarPago, procesarPagoFinal, alternarChatbot, ejecutarCerrarSesionCliente,
  mostrarVistaMiCuenta, procesarActualizarContrasena
});

window.cerrarMenuMovil = (vista) => {
  const nav = document.getElementById("mainNav"), toggle = document.getElementById("menuToggleBtn");
  if (nav) nav.classList.remove("open");
  if (toggle) toggle.textContent = "Menu";
  cambiarVista(vista);
};

document.addEventListener("DOMContentLoaded", () => {
  descargarCatalogoServidor();
  actualizarContadorCarrito();
  cambiarVista("inicio");

  fetch(`${API_URL}/sesion-actual`, { credentials: 'include' })
    .then(res => res.ok ? res.json() : null)
    .then(data => {
      if (data && data.exito && data.usuario) {
        escribirJSON("usuario", data.usuario);
        usuario = data.usuario;
        reiniciarInactividadCliente();
        actualizarNavbarSesion(data.usuario.nombre, data.usuario.rol);
      } else {
        localStorage.removeItem("usuario");
        usuario = null;
      }
    })
    .catch(() => {});

  const toggle = document.getElementById("menuToggleBtn");
  const nav = document.getElementById("mainNav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      nav.classList.toggle("open");
      toggle.textContent = nav.classList.contains("open") ? "Cerrar" : "Menu";
    });
  }

  const body = document.body;
  const toggleBtn = document.getElementById("acc-toggle-btn");
  const menuWindow = document.getElementById("acc-menu-window");
  const closeBtn = document.getElementById("acc-close-btn");

  const chkDark = document.getElementById("acc-dark-mode");
  const chkContrast = document.getElementById("acc-contrast");
  const chkCursor = document.getElementById("acc-cursor");
  const chkReading = document.getElementById("acc-reading-line");
  const chkGrises = document.getElementById("acc-mises-grises");
  const readingGuide = document.getElementById("reading-guide-bar");
  const chkVoice = document.getElementById("acc-voice-reader");

  const b100 = document.getElementById("btn-font-normal");
  const b150 = document.getElementById("btn-font-mid");
  const b200 = document.getElementById("btn-font-max");

  if (toggleBtn && menuWindow) toggleBtn.addEventListener("click", () => { menuWindow.hidden = !menuWindow.hidden; });
  if (closeBtn && menuWindow) closeBtn.addEventListener("click", () => { menuWindow.hidden = true; });

  const config = leerJSON("acc_config", { dark: false, contrast: false, font: "100", mises: "normal", cursor: false, reading: false, voice: false });

  function aplicarConfiguracion() {
    if (chkDark) { body.setAttribute("data-acc-dark", config.dark); chkDark.checked = config.dark; }
    if (chkContrast) { body.setAttribute("data-acc-contrast", config.contrast); chkContrast.checked = config.contrast; }
    body.setAttribute("data-acc-font", config.font);
    if (chkGrises) { body.setAttribute("data-acc-mises", config.mises); chkGrises.checked = (config.mises === "grises"); }
    if (chkCursor) { body.setAttribute("data-acc-cursor", config.cursor); chkCursor.checked = config.cursor; }
    if (readingGuide && chkReading) { readingGuide.hidden = !config.reading; chkReading.checked = config.reading; }
    if (chkVoice) { chkVoice.checked = config.voice; body.setAttribute("data-acc-voice", config.voice); }
    if (b100 && b150 && b200) {
      b100.classList.toggle("active", config.font === "100");
      b150.classList.toggle("active", config.font === "150");
      b200.classList.toggle("active", config.font === "200");
    }
    escribirJSON("acc_config", config);
  }

  if (b100) b100.addEventListener("click", () => { config.font = "100"; aplicarConfiguracion(); });
  if (b150) b150.addEventListener("click", () => { config.font = "150"; aplicarConfiguracion(); });
  if (b200) b200.addEventListener("click", () => { config.font = "200"; aplicarConfiguracion(); });
  if (chkDark) chkDark.addEventListener("change", (e) => { config.dark = e.target.checked; aplicarConfiguracion(); });
  if (chkContrast) chkContrast.addEventListener("change", (e) => { config.contrast = e.target.checked; aplicarConfiguracion(); });
  if (chkCursor) chkCursor.addEventListener("change", (e) => { config.cursor = e.target.checked; aplicarConfiguracion(); });
  if (chkReading) chkReading.addEventListener("change", (e) => { config.reading = e.target.checked; aplicarConfiguracion(); });
  if (chkGrises) chkGrises.addEventListener("change", (e) => { config.mises = e.target.checked ? "grises" : "normal"; aplicarConfiguracion(); });
  if (chkVoice) chkVoice.addEventListener("change", (e) => { config.voice = e.target.checked; aplicarConfiguracion(); if (!config.voice) window.speechSynthesis.cancel(); });

  document.addEventListener("mouseover", (e) => {
    if (!config.voice) return;
    const el = e.target.closest("h1, h2, h3, p, a, button, span, label, strong");
    if (!el || window.lastSpokenElement === el) return;
    window.lastSpokenElement = el;
    let txt = el.innerText || el.textContent;
    if (txt && txt.trim().length > 0) {
      setTimeout(() => {
        if (window.lastSpokenElement !== el) return;
        window.speechSynthesis.cancel();
        let textoFiltrado = txt.trim().replace(/nike/gi, "Naiki").replace(/adidas/gi, "Adidas");
        const u = new SpeechSynthesisUtterance(textoFiltrado);
        u.lang = "es-MX"; u.rate = 1.0; window.speechSynthesis.speak(u);
      }, 100);
    }
  });

  document.addEventListener("mousemove", (e) => {
    if (config.reading && readingGuide) { readingGuide.style.top = `${e.clientY}px`; }
  });

  aplicarConfiguracion();
});

window.procesarFormularioContacto = function(event) {
  event.preventDefault();
  const nombre = document.getElementById("contactoNombre")?.value.trim();
  const email = document.getElementById("contactoEmail")?.value.trim();
  const mensaje = document.getElementById("contactoMensaje")?.value.trim();

  if (!nombre || !email || !mensaje) {
    return Swal.fire('Campos Incompletos', 'Por favor llena todos los datos antes de enviar.', 'warning');
  }

  Swal.fire({
    title: 'Mensaje Recibido',
    text: `Gracias ${nombre}, hemos registrado tu mensaje bajo el correo ${email}. Te responderemos pronto.`,
    icon: 'success',
    confirmButtonColor: '#f36b21'
  });

  document.getElementById("formContactoManual").reset();
};
