const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const nodemailer = require('nodemailer');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'clave_secreta_temporal_cambiar_en_produccion';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { exito: false, mensaje: 'Demasiadas peticiones desde esta IP. Intenta más tarde.' }
});
app.use('/api/', apiLimiter);

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

const db = mysql.createPool({
  multipleStatements: true,
  host: process.env.MYSQL_ADDON_HOST || 'localhost',
  user: process.env.MYSQL_ADDON_USER || 'root',
  password: process.env.MYSQL_ADDON_PASSWORD || '',
  database: process.env.MYSQL_ADDON_DB || 'sneakers_store',
  port: process.env.MYSQL_ADDON_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

db.getConnection((err, connection) => {
  if (err) {
    console.error('❌ Error crítico al conectar con MySQL:', err.message);
    return;
  }
  console.log('🚀 Conexión exitosa con Clever Cloud. Verificando estructura...');

  const scriptTablas = `
    CREATE TABLE IF NOT EXISTS usuarios (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(100) NOT NULL,
      email VARCHAR(100) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      rol VARCHAR(50) DEFAULT 'cliente'
    );
    CREATE TABLE IF NOT EXISTS productos (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(100) NOT NULL,
      marca VARCHAR(50) NOT NULL,
      precio DECIMAL(10,2) NOT NULL,
      stock INT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bitacora (
      id INT AUTO_INCREMENT PRIMARY KEY,
      descripcion TEXT NOT NULL,
      fecha DATETIME NOT NULL
    );
  `;

  connection.query(scriptTablas, (error) => {
    if (error) {
      console.error('Error al crear tablas:', error.message);
      connection.release();
      return;
    }

    const alterQueries = [
      "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS verificado BOOLEAN DEFAULT FALSE",
      "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS token_verificacion VARCHAR(255) NULL",
      "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS mfa_secreto VARCHAR(255) NULL",
      "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS mfa_activo BOOLEAN DEFAULT FALSE",
      "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS intentos_fallidos INT DEFAULT 0",
      "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS bloqueado_hasta DATETIME NULL",
      "ALTER TABLE productos ADD COLUMN IF NOT EXISTS url_imagen VARCHAR(500) DEFAULT 'images/nike1.jpg'",
      "ALTER TABLE productos ADD COLUMN IF NOT EXISTS categoria VARCHAR(50) DEFAULT 'Lifestyle'",
      "ALTER TABLE productos ADD COLUMN IF NOT EXISTS descripcion TEXT",
      "ALTER TABLE productos ADD COLUMN IF NOT EXISTS precio_oferta DECIMAL(10,2) DEFAULT 0.00"
    ];

    alterQueries.forEach(q => connection.query(q, () => {}));
    console.log('✅ Columnas de seguridad y catálogo sincronizadas.');
    connection.release();
  });
});

function verificarToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ exito: false, mensaje: 'Acceso denegado. Token no proporcionado.' });
  }

  jwt.verify(token, JWT_SECRET, (err, usuarioDecodificado) => {
    if (err) {
      return res.status(403).json({ exito: false, mensaje: 'Tu sesión ha expirado o es inválida. Inicia sesión nuevamente.' });
    }
    req.usuario = usuarioDecodificado;
    next();
  });
}

function soloAdmin(req, res, next) {
  if (!req.usuario || req.usuario.rol !== 'admin') {
    return res.status(403).json({ exito: false, mensaje: 'Privilegios insuficientes. Se requiere rol de administrador.' });
  }
  next();
}
app.post('/api/register', async (req, res) => {
  const { nombre, email, password } = req.body;
  if (!nombre || !email || !password) {
    return res.status(400).json({ exito: false, mensaje: 'Por favor, llena todos los campos.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ exito: false, mensaje: 'La contraseña debe tener al menos 8 caracteres.' });
  }

  try {
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    const tokenVerificacion = crypto.randomBytes(32).toString('hex');

    const queryInsert = 'INSERT INTO usuarios (nombre, email, password, rol, verificado, token_verificacion) VALUES (?, ?, ?, "cliente", FALSE, ?)';
    db.execute(queryInsert, [nombre, email, passwordHash, tokenVerificacion], (err) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ exito: false, mensaje: 'El correo electrónico ya está registrado.' });
        return res.status(500).json({ exito: false, mensaje: err.message });
      }

      const urlVerificacion = `${req.protocol}://${req.get('host')}/api/verificar-cuenta/${tokenVerificacion}`;
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'Verifica tu cuenta - Sneakers Store',
        html: `<h2>¡Hola ${nombre}!</h2>
               <p>Gracias por registrarte. Haz clic en el siguiente enlace para activar tu cuenta:</p>
               <a href="${urlVerificacion}" style="padding:10px 20px; background:#f36b21; color:white; text-decoration:none; border-radius:5px;">Verificar mi cuenta</a>`
      };

      if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        transporter.sendMail(mailOptions, (mailErr) => {
          if (mailErr) console.error('Error al enviar correo:', mailErr);
        });
      }

      res.json({ exito: true, mensaje: 'Cuenta creada. Revisa tu correo para verificarla antes de iniciar sesión.' });
    });
  } catch (error) {
    res.status(500).json({ exito: false, mensaje: 'Error interno al procesar el registro.' });
  }
});

app.get('/api/verificar-cuenta/:token', (req, res) => {
  const { token } = req.params;
  const query = 'UPDATE usuarios SET verificado = TRUE, token_verificacion = NULL WHERE token_verificacion = ?';
  db.execute(query, [token], (err, result) => {
    if (err || result.affectedRows === 0) {
      return res.status(400).send('<h1>Enlace inválido o cuenta ya verificada.</h1>');
    }
    res.send('<h1>¡Cuenta verificada con éxito!</h1><p>Ya puedes cerrar esta pestaña e iniciar sesión en Sneakers Store.</p>');
  });
});

app.post('/api/login', (req, res) => {
  const { email, password, codigoMFA } = req.body;
  if (!email || !password) return res.status(400).json({ exito: false, mensaje: 'Campos incompletos.' });

  const query = 'SELECT * FROM usuarios WHERE email = ?';
  db.execute(query, [email], async (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    if (results.length === 0) return res.status(401).json({ exito: false, mensaje: 'Usuario o contraseña incorrectos.' });

    const user = results[0];

    if (user.bloqueado_hasta && new Date(user.bloqueado_hasta) > new Date()) {
      const minutosRestantes = Math.ceil((new Date(user.bloqueado_hasta) - new Date()) / 60000);
      return res.status(423).json({
        exito: false,
        mensaje: `Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intenta en ${minutosRestantes} minutos.`
      });
    }

    const passwordValida = await bcrypt.compare(password, user.password);

    if (!passwordValida) {
      const nuevosIntentos = (user.intentos_fallidos || 0) + 1;
      if (nuevosIntentos >= 5) {
        db.execute('UPDATE usuarios SET intentos_fallidos = ?, bloqueado_hasta = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?', [nuevosIntentos, user.id]);
        return res.status(423).json({ exito: false, mensaje: 'Has excedido los 5 intentos. Cuenta bloqueada por 15 minutos.' });
      } else {
        db.execute('UPDATE usuarios SET intentos_fallidos = ? WHERE id = ?', [nuevosIntentos, user.id]);
        return res.status(401).json({ exito: false, mensaje: `Contraseña incorrecta. Te quedan ${5 - nuevosIntentos} intentos.` });
      }
    }

    if (!user.verificado) {
      return res.status(403).json({ exito: false, mensaje: 'Debes verificar tu correo electrónico antes de iniciar sesión.' });
    }

    if (user.mfa_activo) {
      if (!codigoMFA) {
        return res.json({ exito: false, requiereMFA: true, mensaje: 'Ingresa el código de 6 dígitos de tu aplicación autenticadora.' });
      }
      const tokenValido = speakeasy.totp.verify({
        secret: user.mfa_secreto,
        encoding: 'base32',
        token: codigoMFA,
        window: 1
      });
      if (!tokenValido) {
        return res.status(401).json({ exito: false, requiereMFA: true, mensaje: 'Código MFA incorrecto o expirado.' });
      }
    }

    db.execute('UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?', [user.id]);

    const tokenJWT = jwt.sign(
      { id: user.id, nombre: user.nombre, email: user.email, rol: user.rol },
      JWT_SECRET,
      { expiresIn: '30m' }
    );

    res.json({
      exito: true,
      token: tokenJWT,
      nombre: user.nombre,
      email: user.email,
      rol: user.rol
    });
  });
});

app.post('/api/usuarios/mfa/generar', verificarToken, (req, res) => {
  const secret = speakeasy.generateSecret({ name: `SneakersStore (${req.usuario.email})` });

  db.execute('UPDATE usuarios SET mfa_secreto = ? WHERE id = ?', [secret.base32, req.usuario.id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: 'Error al generar secreto MFA.' });

    QRCode.toDataURL(secret.otpauth_url, (qrErr, dataUrl) => {
      if (qrErr) return res.status(500).json({ exito: false, mensaje: 'Error al generar código QR.' });
      res.json({ exito: true, qrCode: dataUrl, secreto: secret.base32 });
    });
  });
});

app.post('/api/usuarios/mfa/activar', verificarToken, (req, res) => {
  const { codigo } = req.body;
  db.execute('SELECT mfa_secreto FROM usuarios WHERE id = ?', [req.usuario.id], (err, results) => {
    if (err || results.length === 0) return res.status(400).json({ exito: false, mensaje: 'Usuario no encontrado.' });

    const verificado = speakeasy.totp.verify({
      secret: results[0].mfa_secreto,
      encoding: 'base32',
      token: codigo
    });

    if (!verificado) return res.status(400).json({ exito: false, mensaje: 'Código inválido. Intenta nuevamente.' });

    db.execute('UPDATE usuarios SET mfa_activo = TRUE WHERE id = ?', [req.usuario.id], () => {
      res.json({ exito: true, mensaje: 'Autenticación de dos factores (2FA) activada correctamente.' });
    });
  });
});
app.get('/api/productos', (req, res) => {
  const query = 'SELECT id, nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion FROM productos ORDER BY id DESC';
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });

    const productosMapeados = results.map(p => ({
      id: p.id,
      nombre: p.nombre || "Modelo Exclusivo",
      marca: p.marca || "Sneakers",
      precio: p.precio ? parseFloat(p.precio) : 0.00,
      precio_oferta: p.precio_oferta ? parseFloat(p.precio_oferta) : 0.00,
      url_imagen: p.url_imagen || "images/nike1.jpg",
      imagen: p.url_imagen || "images/nike1.jpg",
      categoria: p.categoria || "Lifestyle",
      descripcion: p.descripcion || `Modelo exclusivo de la marca ${p.marca || 'Sneakers'}.`,
      etiqueta: (p.stock && p.stock <= 3) ? "¡ÚLTIMOS PARES!" : "SNEAKERS"
    }));

    res.json(productosMapeados);
  });
});

app.put('/api/usuarios/password', verificarToken, async (req, res) => {
  const { nuevaPassword } = req.body;
  if (!nuevaPassword || nuevaPassword.length < 8) {
    return res.status(400).json({ exito: false, mensaje: "La nueva contraseña debe tener al menos 8 caracteres." });
  }

  const hash = await bcrypt.hash(nuevaPassword, 10);
  db.execute("UPDATE usuarios SET password = ? WHERE id = ?", [hash, req.usuario.id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, mensaje: "Contraseña actualizada con éxito." });
  });
});

app.post('/api/productos/procesar-compra', verificarToken, async (req, res) => {
  const { productosComprados } = req.body;
  if (!productosComprados || !Array.isArray(productosComprados) || productosComprados.length === 0) {
    return res.status(400).json({ exito: false, mensaje: 'El carrito de compras está vacío.' });
  }

  const comprador = req.usuario.nombre;
  let errores = [];

  for (const item of productosComprados) {
    const idProducto = parseInt(item.id, 10);
    const cantidad = parseInt(item.cantidad, 10) || 1;
    if (!idProducto || cantidad <= 0) continue;

    await new Promise((resolve) => {
      db.query('SELECT nombre, stock FROM productos WHERE id = ?', [idProducto], (err, rows) => {
        if (err || !rows || rows.length === 0) {
          errores.push(`Producto ID #${idProducto} no encontrado.`);
          return resolve();
        }
        const stockActual = parseInt(rows[0].stock, 10) || 0;
        if (stockActual < cantidad) {
          errores.push(`Stock insuficiente para "${rows[0].nombre}". Disponible: ${stockActual}.`);
          return resolve();
        }

        const nuevoStock = stockActual - cantidad;
        db.execute('UPDATE productos SET stock = ? WHERE id = ?', [nuevoStock, idProducto], (updateErr) => {
          if (!updateErr) {
            const nota = `${comprador} adquirió ${cantidad} u. de "${rows[0].nombre}" (ID #${idProducto}). Stock: ${stockActual} -> ${nuevoStock}.`;
            db.execute('INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())', [nota], () => resolve());
          } else {
            resolve();
          }
        });
      });
    });
  }

  if (errores.length > 0) {
    return res.status(400).json({ exito: false, mensaje: errores.join(' | ') });
  }

  res.json({ exito: true, mensaje: 'Compra procesada y stock actualizado correctamente.' });
});

app.get('/api/admin/movimientos', verificarToken, soloAdmin, (req, res) => {
  db.execute('SELECT id, descripcion, fecha FROM bitacora ORDER BY id DESC LIMIT 15', [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, movimientos: results });
  });
});

app.get('/api/admin/usuarios', verificarToken, soloAdmin, (req, res) => {
  db.execute('SELECT id, nombre, email, rol, verificado, mfa_activo FROM usuarios ORDER BY id DESC', [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, usuarios: results });
  });
});

app.put('/api/admin/usuarios/rol', verificarToken, soloAdmin, (req, res) => {
  const { id, nuevoRol } = req.body;
  if (!id || (nuevoRol !== 'admin' && nuevoRol !== 'cliente')) {
    return res.status(400).json({ exito: false, mensaje: 'Datos no válidos.' });
  }
  db.execute('UPDATE usuarios SET rol = ? WHERE id = ?', [nuevoRol, id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, mensaje: 'Rango actualizado.' });
  });
});

app.delete('/api/admin/usuarios/:id', verificarToken, soloAdmin, (req, res) => {
  if (Number(req.params.id) === Number(req.usuario.id)) {
    return res.status(400).json({ exito: false, mensaje: 'No puedes eliminar tu propia cuenta de administrador.' });
  }
  db.execute("DELETE FROM usuarios WHERE id = ?", [req.params.id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, mensaje: "Usuario eliminado." });
  });
});

app.get('/api/admin/productos', verificarToken, soloAdmin, (req, res) => {
  db.query('SELECT * FROM productos ORDER BY id DESC', [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, productos: results });
  });
});

app.post('/api/admin/productos', verificarToken, soloAdmin, (req, res) => {
  const { nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion } = req.body;
  const sql = "INSERT INTO productos (nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
  db.execute(sql, [nombre, marca, precio, precio_oferta || 0, stock, url_imagen || 'images/nike1.jpg', categoria || 'Lifestyle', descripcion || ''], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    const nota = `${req.usuario.nombre} agregó el modelo "${nombre}" (${stock} u.).`;
    db.execute("INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())", [nota], () => {
      res.json({ exito: true, mensaje: "Producto registrado." });
    });
  });
});

app.put('/api/admin/productos/:id', verificarToken, soloAdmin, (req, res) => {
  const { nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion } = req.body;
  const sql = 'UPDATE productos SET nombre = ?, marca = ?, precio = ?, precio_oferta = ?, stock = ?, url_imagen = ?, categoria = ?, descripcion = ? WHERE id = ?';
  db.execute(sql, [nombre, marca, precio, precio_oferta || 0, stock, url_imagen, categoria || 'Lifestyle', descripcion || '', req.params.id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    const nota = `${req.usuario.nombre} modificó el modelo #${req.params.id}: "${nombre}" (Stock: ${stock} u.).`;
    db.execute('INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())', [nota], () => {
      res.json({ exito: true, mensaje: 'Producto actualizado.' });
    });
  });
});

app.delete('/api/admin/productos/:id', verificarToken, soloAdmin, (req, res) => {
  db.execute('DELETE FROM productos WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    const nota = `${req.usuario.nombre} eliminó el producto ID #${req.params.id}.`;
    db.execute("INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())", [nota], () => {
      res.json({ exito: true, mensaje: "Producto eliminado." });
    });
  });
});

app.get('/', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🎯 Servidor seguro corriendo en el puerto ${PORT}`);
});
