"use strict";

const API_URL = "/api";

const PRODUCTOS_INICIALES = [
  { id: 3, nombre: "Nike Air Max Pulse", precio: 2500, imagen: "images/Nike air max.jpg", categoria: "Running", descripcion: "Estilo retro icónico con el soporte del mañana.", etiqueta: "NUEVO" },
  { id: 1, nombre: "Adidas Street Flex", precio: 2100, imagen: "images/adidas1.jpg", categoria: "Lifestyle", descripcion: "Amortiguación cómoda para tu ritmo diario.", etiqueta: "MÁS VENDIDO" },
  { id: 2, nombre: "Jordan Street One", precio: 3200, imagen: "images/jordan_one.jpg", categoria: "Lifestyle", descripcion: "Un clásico urbano con mucha personalidad.", etiqueta: "FAVORITO" },
  { id: 4, nombre: "Nike Pulse Red", precio: 2400, imagen: "images/nike_pulse.jpg", categoria: "Running", descripcion: "Energía pura y ligereza en cada pisada.", etiqueta: "NUEVO" },
  { id: 5, nombre: "Nike Revolution Volt", precio: 1900, imagen: "images/nike_revolution.jpg", categoria: "Running", descripcion: "Ligereza y soporte para sumar kilómetros.", etiqueta: "NUEVO" },
  { id: 6, nombre: "Nike Revolution Runner", precio: 1900, imagen: "images/nike1.jpg", categoria: "Running", descripcion: "Diseñado para dominar la pista o el asfalto.", etiqueta: "Lifestyle" },
  { id: 7, nombre: "Nike Court Classic", precio: 1800, imagen: "images/nike2.jpg", categoria: "Training", descripcion: "Diseño clásico para la cancha y la calle.", etiqueta: "Clásico" },
  { id: 8, merge: true, nombre: "Puma Caracal White", precio: 2200, imagen: "images/puma.jpg", categoria: "Lifestyle", descripcion: "Limpio, atemporal y sumamente versátil.", etiqueta: "Favorito" },
  { id: 9, nombre: "Puma Flex Black", precio: 2150, imagen: "images/puma_flex.jpg", categoria: "Lifestyle", descripcion: "Contraste audaz para un look urbano único.", etiqueta: "NUEVO" }
];

const leerJSON = (clave, alternativa) => {
  try { const valor = JSON.parse(localStorage.getItem(clave)); return valor ?? alternativa; }
  catch { return alternativa; }
};

function escribirJSON(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true; }
  catch (error) { return false; }
}

let productos = leerJSON("productos", PRODUCTOS_INICIALES);
let carrito = leerJSON("carrito", []);
let usuario = leerJSON("usuario", null);
let terminoBusqueda = "";
let ordenarPor = "featured";

const escapar = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "'" })[c]);
const precioMXN = valor => Number(valor || 0).toLocaleString("es-MX");

function cambiarVista(vista) {
  document.querySelectorAll(".view").forEach(seccion => { 
    seccion.hidden = seccion.id !== vista; 
  });
  if (vista === "productos") mostrarProductos();
  if (vista === "carrito") verCarrito();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function crearTarjeta(p) {
  return `
    <article class="product-card">
      <div class="product-image">
        <img src="${escapar(p.imagen)}" alt="${escapar(p.nombre)}" onerror="this.style.opacity='.12'">
        <span class="product-tag">${escapar(p.etiqueta || "SNEAKERS")}</span>
      </div>
      <div class="product-info">
        <span class="product-category">${escapar(p.categoria || "Lifestyle")}</span>
        <h3>${escapar(p.nombre)}</h3>
        <p class="product-description">${escapar(p.descripcion)}</p>
        <div class="product-bottom-store">
          <span class="price">$${precioMXN(p.precio)} <small>MXN</small></span>
          <button class="btn-add-to-cart" onclick="agregar(${Number(p.id)})">🛒 Agregar al carrito</button>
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
}

function actualizarContadorCarrito() {
  const total = carrito.reduce((suma, p) => suma + Number(p.cantidad || 1), 0);
  const badge = document.getElementById("cartCount"); if (badge) badge.textContent = total;
}

function verCarrito() {
  const lista = document.getElementById("listaCarrito"); 
  if (!lista) return;
  
  if (!carrito.length) {
    lista.innerHTML = `
      <li class="empty-cart-premium">
        <div class="empty-cart-icon">🛒</div>
        <h3>Tu carrito está esperando</h3>
        <p>Parece que aún no has añadido ningún par de sneakers a tu colección.</p>
        <button class="btn-empty-explore" onclick="cambiarVista('productos')">Explorar Catálogo ↗</button>
      </li>
    `;
    const res = document.getElementById("resumenCarrito"); if (res) res.style.display = "none";
  } else {
    const res = document.getElementById("resumenCarrito"); if (res) res.style.display = "block";
    lista.innerHTML = carrito.map(p => `
      <li class="cart-item">
        <div style="display: flex; align-items: center; gap: 16px;">
          <img src="${escapar(p.imagen)}" style="width: 64px; height: 64px; object-fit: cover; border-radius: 8px;">
          <div><strong>${escapar(p.nombre)}</strong><br><small>$${precioMXN(p.precio)} MXN</small></div>
        </div>
        <div>
          <span>Cant: <b>${p.cantidad}</b></span>
          <button onclick="eliminarDelCarrito(${p.id})" style="color:red; background:none; border:none; margin-left:12px;">🗑️</button>
        </div>
      </li>
    `).join("");

    const subtotal = carrito.reduce((suma, p) => suma + (p.precio * p.cantidad), 0);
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

      destinoResumen.innerHTML = "<h3>Resumen de compra</h3>" +
        "<div class='summary-row'><span>Subtotal</span><span>\$" + precioMXN(subtotal) + " MXN</span></div>" +
        "<div class='summary-row'><span>Envío</span><span>" + (envio === 0 ? "Gratis" : "\$" + precioMXN(envio) + " MXN") + "</span></div>" +
        "<hr style='width:100%; margin: 5px 0;'>" +
        "<div class='summary-row total-row'><span>Total</span><span>\$" + precioMXN(total) + " MXN</span></div>" +
        "<button class='btn-checkout' onclick='procesarPago()'>Proceder al pago</button>";
    }
  }
}

function eliminarDelCarrito(id) {
  const idx = carrito.findIndex(item => Number(item.id) === Number(id));
  if (idx > -1) {
    if (carrito[idx].cantidad > 1) carrito[idx].cantidad -= 1;
    else carrito.splice(idx, 1);
    escribirJSON("carrito", carrito); verCarrito(); actualizarContadorCarrito();
  }
}

function procesarLoginForm(event) {
  event.preventDefault();
  const email = document.getElementById("loginUsername")?.value.trim();
  const password = document.getElementById("loginPassword")?.value;

  if (email === "admin" && password === "123") {
    escribirJSON("usuario", { nombre: "Tim Admin", rol: "admin" });
    alert("¡Bienvenido de vuelta, Tim Admin!");
    window.location.href = "admin.html";
    return;
  }

  fetch(`${API_URL}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  })
  .then(res => res.json())
  .then(data => {
    if (data.exito) {
      escribirJSON("usuario", { nombre: data.nombre, rol: data.rol });
      alert(`¡Bienvenido de vuelta, ${data.nombre}!`);
      actualizarNavbarSesion(data.nombre);
      if (data.rol === "admin") { window.location.href = "admin.html"; } 
      else { window.location.href = "index.html"; }
    } else { alert(`❌ Error: ${data.mensaje}`); }
  })
  .catch(() => alert("❌ Error de enlace de red."));
}

function actualizarNavbarSesion(nombreUsuario) {
  const loginBtn = document.getElementById("menuLoginBtn");
  if (loginBtn) {
    loginBtn.textContent = "Cerrar Sesión 👤";
    loginBtn.style.color = "var(--orange-dark)"; 
    loginBtn.setAttribute("onclick", "ejecutarCerrarSesionCliente()");
  }
}

function ejecutarCerrarSesionCliente() {
  localStorage.removeItem("usuario");
  alert("Sesión finalizada correctamente.");
  const loginBtn = document.getElementById("menuLoginBtn");
  if (loginBtn) {
    loginBtn.textContent = "Iniciar Sesión 👤";
    loginBtn.setAttribute("onclick", "cambiarVista('login')");
  }
  cambiarVista("inicio");
}

function procesarRegistroForm(event) {
  event.preventDefault();
  const nombre = document.getElementById("registroNombre")?.value.trim();
  const email = document.getElementById("registroEmail")?.value.trim();
  const password = document.getElementById("registroPassword")?.value;
  fetch(`${API_URL}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre, email, password })
  })
  .then(res => res.json())
  .then(data => {
    if (data.exito) { alert("Cuenta creada con éxito."); cambiarVista("login"); }
    else { alert(data.mensaje); }
  })
  .catch(() => alert("Fallo de red en el servidor."));
}
function procesarPago() {
  if (!carrito.length) return alert("Carrito vacío");
  cambiarVista("checkout");
  const f = new Date();
  const txtFecha = document.getElementById("ticketFecha");
  if (txtFecha) txtFecha.textContent = `Fecha: ${f.toLocaleDateString()} | Hora: ${f.toLocaleTimeString()}`;

  let htmlStr = ""; let sub = 0;
  carrito.forEach(i => {
    htmlStr += `<div style="display:flex; justify-content:space-between;"><span>${i.cantidad}x ${i.nombre}</span><span>$${(i.precio * i.cantidad).toLocaleString()} MXN</span></div>`;
    sub += i.precio * i.cantidad;
  });
  const env = sub >= 4500 ? 0 : 250;
  htmlStr += `<div style="display:flex; justify-content:space-between; font-size:11px; color:#555;"><span>+ Envío</span><span>$${env} MXN</span></div>`;
  document.getElementById("ticketProductosListado").innerHTML = htmlStr;
  document.getElementById("ticketTotalMonto").textContent = `$${(sub + env).toLocaleString()} MXN`;
}

function procesarPagoFinal(event) {
  event.preventDefault();
  alert("Procesando pago seguro con Mercado Pago...");
  const productosComprados = [...carrito];

  let peticiones = productosComprados.map(item => {
    const idBuscar = Number(item.id || item.ID);
    if (!idBuscar) return Promise.resolve();

    const prodCatalogo = productos.find(p => Number(p.id || p.ID) === idBuscar);
    const stockActual = prodCatalogo && prodCatalogo.stock !== undefined ? Number(prodCatalogo.stock) : 10;
    const cantidadComprada = Number(item.cantidad || 1);
    const nuevoStock = Math.max(0, stockActual - cantidadComprada);

    if (prodCatalogo) { prodCatalogo.stock = nuevoStock; }

    return fetch(`${API_URL}/admin/productos/stock`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: idBuscar, nuevoStock: nuevoStock })
    })
    .then(res => res.json())
    .catch(err => console.error("Error stock PUT:", err));
  });

  Promise.all(peticiones).then(() => {
    escribirJSON("productos", productos);
    carrito = []; 
    escribirJSON("carrito", []); 
    actualizarContadorCarrito();
    cambiarVista("compraExitosa");

    const element = document.getElementById("ticketImprimible");
    if (element && typeof html2pdf !== "undefined") {
      const opt = { 
        margin: 12, filename: 'Ticket_SneakersStore.pdf', image: { type: 'jpeg', quality: 0.98 }, 
        html2canvas: { scale: 2, useCORS: true }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' } 
      };
      html2pdf().set(opt).from(element).save();
    }
  });
}

window.cambiarVista = cambiarVista;
window.buscar = buscar;
window.ordenarProductos = ordenarProductos;
window.agregar = agregar;
window.eliminarDelCarrito = eliminarDelCarrito;
window.procesarLoginForm = procesarLoginForm;
window.procesarRegistroForm = procesarRegistroForm;
window.procesarPago = procesarPago;
window.procesarPagoFinal = procesarPagoFinal;
window.ejecutarCerrarSesionCliente = ejecutarCerrarSesionCliente;

document.addEventListener("DOMContentLoaded", () => {
  actualizarContadorCarrito();
  const userSesion = leerJSON("usuario", null);
  if (userSesion && userSesion.rol !== "admin") { actualizarNavbarSesion(userSesion.nombre); }

  const menuToggle = document.getElementById("menuToggleBtn");
  const mainNav = document.getElementById("mainNav");
  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      mainNav.classList.toggle("open");
      menuToggle.textContent = mainNav.classList.contains("open") ? "✕" : "☰";
    });
  }
});

function cerrarMenuMovil(vista) {
  const mainNav = document.getElementById("mainNav");
  if (mainNav) mainNav.classList.remove("open");
  cambiarVista(vista);
}
window.cerrarMenuMovil = cerrarMenuMovil;

document.addEventListener("DOMContentLoaded", () => {
  const campoFecha = document.querySelector('input[placeholder="MM/AA"]');
  if (campoFecha) {
    campoFecha.setAttribute("maxlength", "5");
    campoFecha.addEventListener("input", (e) => {
      let valor = e.target.value.replace(/\D/g, "");
      if (valor.length > 2) { e.target.value = valor.substring(0, 2) + "/" + valor.substring(2, 4); } 
      else { e.target.value = valor; }
    });
  }

  const campoTarjeta = document.querySelector('input[placeholder="Número de Tarjeta"]');
  if (campoTarjeta) {
    campoTarjeta.setAttribute("maxlength", "19");
    campoTarjeta.addEventListener("input", (e) => {
      let valor = e.target.value.replace(/\D/g, "");
      let bloques = valor.match(/.{1,4}/g);
      if (bloques) { e.target.value = bloques.join(" "); }
    });
  }
});
document.addEventListener("DOMContentLoaded", () => {
  const body = document.body;

  const toggleBtn = document.getElementById("acc-toggle-btn");
  const menuWindow = document.getElementById("acc-menu-window");
  const closeBtn = document.getElementById("acc-close-btn");
  const chkDark = document.getElementById("acc-dark-mode");
  const chkContrast = document.getElementById("acc-contrast");
  const chkCursor = document.getElementById("acc-cursor");
  const chkReading = document.getElementById("acc-reading-line");
  const selectMises = document.getElementById("acc-mises");
  const readingGuide = document.getElementById("reading-guide-bar");
  const chkVoice = document.getElementById("acc-voice-reader");
  const btnFontNormal = document.getElementById("btn-font-normal");
  const btnFontMid = document.getElementById("btn-font-mid");
  const fontMax = document.getElementById("btn-font-max");

  const chatTrigger = document.getElementById("chat-trigger-btn");
  const chatWindow = document.getElementById("chat-window-native");
  const chatClose = document.getElementById("chat-close-btn-native");
  const chatInput = document.getElementById("chat-input-native");
  const chatSend = document.getElementById("chat-send-btn-native");
  const messagesContainer = document.getElementById("chat-messages-container");

  if (toggleBtn) toggleBtn.addEventListener("click", () => { menuWindow.hidden = !menuWindow.hidden; });
  if (closeBtn) closeBtn.addEventListener("click", () => { menuWindow.hidden = true; });
  if (chatTrigger) chatTrigger.addEventListener("click", () => { chatWindow.hidden = !chatWindow.hidden; });
  if (chatClose) chatClose.addEventListener("click", () => { chatWindow.hidden = true; });

  const config = JSON.parse(localStorage.getItem("acc_config")) || {
    dark: false, contrast: false, font: "100", mises: "normal", cursor: false, reading: false, voice: false
  };

  function aplicarConfiguracion() {
    body.setAttribute("data-acc-dark", config.dark);
    if (chkDark) chkDark.checked = config.dark;
    body.setAttribute("data-acc-contrast", config.contrast);
    if (chkContrast) chkContrast.checked = config.contrast;

    body.setAttribute("data-acc-font", config.font);
    if (btnFontNormal && btnFontMid && fontMax) {
      [btnFontNormal, btnFontMid, fontMax].forEach(b => b.classList.remove("active"));
      if (config.font === "100") btnFontNormal.classList.add("active");
      if (config.font === "150") btnFontMid.classList.add("active");
      if (config.font === "200") fontMax.classList.add("active");
    }

    body.setAttribute("data-acc-mises", config.mises);
    if (selectMises) selectMises.value = config.mises;
    body.setAttribute("data-acc-cursor", config.cursor);
    if (chkCursor) chkCursor.checked = config.cursor;

    if (readingGuide) readingGuide.hidden = !config.reading;
    if (chkReading) chkReading.checked = config.reading;
    if (chkVoice) chkVoice.checked = config.voice;
    body.setAttribute("data-acc-voice", config.voice);

    localStorage.setItem("acc_config", JSON.stringify(config));
  }

  if (chkDark) chkDark.addEventListener("change", (e) => { config.dark = e.target.checked; aplicarConfiguracion(); });
  if (chkContrast) chkContrast.addEventListener("change", (e) => { config.contrast = e.target.checked; aplicarConfiguracion(); });
  if (chkCursor) chkCursor.addEventListener("change", (e) => { config.cursor = e.target.checked; aplicarConfiguracion(); });
  if (chkReading) chkReading.addEventListener("change", (e) => { config.reading = e.target.checked; aplicarConfiguracion(); });
  if (selectMises) selectMises.addEventListener("change", (e) => { config.mises = e.target.value; aplicarConfiguracion(); });

  if (btnFontNormal) btnFontNormal.addEventListener("click", () => { config.font = "100"; aplicarConfiguracion(); });
  if (btnFontMid) btnFontMid.addEventListener("click", () => { config.font = "150"; aplicarConfiguracion(); });
  if (fontMax) fontMax.addEventListener("click", () => { config.font = "200"; aplicarConfiguracion(); });

  if (chkVoice) chkVoice.addEventListener("change", (e) => { 
    config.voice = e.target.checked; aplicarConfiguracion(); 
    if(!config.voice) window.speechSynthesis.cancel(); 
  });

  document.addEventListener("mouseover", (e) => {
    if (!config.voice) return;
    const tags = ["H1", "H2", "H3", "H4", "P", "SPAN", "BUTTON", "A", "TD", "STRONG"];
    if (tags.includes(e.target.tagName)) {
      const txt = e.target.innerText || e.target.textContent;
      let mod = txt ? txt.trim() : "";
      mod = mod.replace(/Nike/gi, "Naiki").replace(/Adidas/gi, "Adídas");
      if (mod !== "") {
        window.speechSynthesis.cancel();
        const enu = new SpeechSynthesisUtterance(mod);
        enu.lang = "es-MX"; enu.rate = 1.1; window.speechSynthesis.speak(enu);
      }
    }
  });

  window.addEventListener("mousemove", (e) => {
    if (config.reading && readingGuide) { readingGuide.style.top = `${e.clientY}px`; }
  });

  function agregarMensaje(t, r) {
    if (!messagesContainer) return;
    const d = document.createElement("div");
    d.className = r === "user" ? "msg-user" : "msg-bot";
    d.innerHTML = t; messagesContainer.appendChild(d);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function procesarRespuestaBot(m) {
    const t = m.toLowerCase();
    let r = "Lo siento, no entendí tu consulta. 😅 Puedes preguntar por **horarios**, **envío** o **devolución**.";

    if (t.includes("hora") || t.includes("horario")) {
      r = "⏰ <b>Nuestros Horarios:</b><br>Lunes a Viernes: 9:00 AM - 7:00 PM<br>Sábados: 10:00 AM - 4:00 PM.";
    } else if (t.includes("envio") || t.includes("costo") || t.includes("gratis")) {
      r = "🚚 <b>Envíos:</b><br>Cuesta \$250 MXN. ¡Es <b>gratis</b> en compras mayores a \$4,500 MXN!";
    } else if (t.includes("devolu") || t.includes("cambio")) {
      r = "🔄 <b>Devoluciones:</b><br>Tienes hasta 15 días naturales. El producto debe estar nuevo en su caja.";
    } else if (t.includes("original") || t.includes("auten")) {
      r = "👟 Todos nuestros sneakers son 100% auténticos de distribuidores autorizados.";
    } else if (t.includes("asesor") || t.includes("humano")) {
      r = "👤 Transfiriendo con un asesor humano. Espera estimada: 3 minutos.";
    }
    setTimeout(() => { agregarMensaje(r, "bot"); }, 500);
  }

  function enviarMensajeUsuario() {
    if (!chatInput) return;
    const m = chatInput.value.trim(); if (m === "") return;
    agregarMensaje(m, "user"); chatInput.value = ""; procesarRespuestaBot(m);
  }

  if (chatSend) chatSend.addEventListener("click", enviarMensajeUsuario);
  if (chatInput) chatInput.addEventListener("keypress", (e) => { if (e.key === "Enter") enviarMensajeUsuario(); });

  aplicarConfiguracion();
});
