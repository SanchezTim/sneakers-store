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
const cookieParser = require('cookie-parser');
const crypto = require('crypto');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 8080;
const JWT_SECRET = process.env.JWT_SECRET || 'clave_secreta_local_2026';
const ES_PRODUCCION = process.env.NODE_ENV === 'production' || Boolean(process.env.MYSQL_ADDON_HOST);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: { exito: false, mensaje: 'Demasiadas peticiones. Intenta mas tarde.' }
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
    console.error('Error al conectar con MySQL:', err.message);
    return;
  }
  console.log('Conexion establecida con la base de datos.');
  connection.release();
});

function verificarToken(req, res, next) {
  const token = req.cookies && req.cookies.sesion_token;

  if (!token) {
    return res.status(401).json({ exito: false, mensaje: 'No autorizado. Inicia sesion.' });
  }

  jwt.verify(token, JWT_SECRET, (err, usuarioDecodificado) => {
    if (err) {
      res.clearCookie('sesion_token');
      return res.status(403).json({ exito: false, mensaje: 'Tu sesion ha expirado.' });
    }
    req.usuario = usuarioDecodificado;
    next();
  });
}

function soloAdmin(req, res, next) {
  if (!req.usuario || req.usuario.rol !== 'admin') {
    return res.status(403).json({ exito: false, mensaje: 'Acceso restringido a administradores.' });
  }
  next();
}
app.post('/api/register', async (req, res) => {
  const { nombre, email, password } = req.body;
  if (!nombre || !email || !password) {
    return res.status(400).json({ exito: false, mensaje: 'Todos los campos son obligatorios.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ exito: false, mensaje: 'La contrasena debe tener al menos 8 caracteres.' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const tokenVerificacion = crypto.randomBytes(32).toString('hex');

    const sql = 'INSERT INTO usuarios (nombre, email, password, rol, verificado, token_verificacion) VALUES (?, ?, ?, "cliente", FALSE, ?)';
    db.execute(sql, [nombre, email, passwordHash, tokenVerificacion], (err) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(400).json({ exito: false, mensaje: 'Este correo ya se encuentra registrado.' });
        }
        return res.status(500).json({ exito: false, mensaje: err.message });
      }

      const urlVerificacion = `${req.protocol}://${req.get('host')}/api/verificar-cuenta/${tokenVerificacion}`;
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'Verificacion de cuenta - Sneakers Store',
        html: `<h3>Hola ${nombre}</h3>
               <p>Confirma tu direccion de correo haciendo clic en el siguiente enlace para activar tu cuenta:</p>
               <a href="${urlVerificacion}" style="padding:10px 18px; background:#f36b21; color:#fff; text-decoration:none; border-radius:5px;">Activar cuenta</a>`
      };

      if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        transporter.sendMail(mailOptions, (mailErr) => {
          if (mailErr) console.error('Error enviando correo:', mailErr.message);
        });
      }

      res.json({ exito: true, mensaje: 'Registro exitoso. Revisa tu correo para activar la cuenta.' });
    });
  } catch (error) {
    res.status(500).json({ exito: false, mensaje: 'Error interno en el servidor.' });
  }
});

app.get('/api/verificar-cuenta/:token', (req, res) => {
  const { token } = req.params;
  const sql = 'UPDATE usuarios SET verificado = TRUE, token_verificacion = NULL WHERE token_verificacion = ?';
  db.execute(sql, [token], (err, result) => {
    if (err || result.affectedRows === 0) {
      return res.status(400).send('<h2>Enlace invalido o cuenta ya verificada.</h2>');
    }
    res.send('<h2>Cuenta verificada correctamente.</h2><p>Ya puedes cerrar esta ventana e iniciar sesion.</p>');
  });
});

app.post('/api/login', async (req, res) => {
  const { email, password, codigoMFA, captchaToken } = req.body;
  if (!email || !password) {
    return res.status(400).json({ exito: false, mensaje: 'Ingresa correo y contrasena.' });
  }

  if (!codigoMFA) {
    if (!captchaToken) {
      return res.status(400).json({ exito: false, mensaje: 'Completa el reCAPTCHA.' });
    }
    try {
      const secretKey = process.env.RECAPTCHA_SECRET_KEY || '6Lf93TcuAAAAACNjsXX4LO5lkx0M7O964YvOxCGG';
      const verifyUrl = "https://www." + "google.com" + `/recaptcha/api/siteverify?secret=${secretKey}&response=${captchaToken}`;
      const googleRes = await fetch(verifyUrl, { method: 'POST' });
      const googleData = await googleRes.json();

      if (!googleData.success) {
        return res.status(400).json({ exito: false, mensaje: 'Captcha invalido o expirado.' });
      }
    } catch (e) {
      return res.status(500).json({ exito: false, mensaje: 'Error validando reCAPTCHA.' });
    }
  }

  db.execute('SELECT * FROM usuarios WHERE email = ?', [email], async (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    if (results.length === 0) {
      return res.status(401).json({ exito: false, mensaje: 'Credenciales incorrectas.' });
    }

    const user = results[0];

    if (user.bloqueado_hasta && new Date(user.bloqueado_hasta) > new Date()) {
      const minutos = Math.ceil((new Date(user.bloqueado_hasta) - new Date()) / 60000);
      return res.status(423).json({
        exito: false,
        mensaje: `Cuenta bloqueada temporalmente. Intenta de nuevo en ${minutos} minutos.`
      });
    }

    const coincide = await bcrypt.compare(password, user.password);

    if (!coincide) {
      const intentos = (user.intentos_fallidos || 0) + 1;
      if (intentos >= 5) {
        db.execute('UPDATE usuarios SET intentos_fallidos = ?, bloqueado_hasta = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?', [intentos, user.id], () => {});
        return res.status(423).json({ exito: false, mensaje: 'Cuenta bloqueada por 15 minutos tras 5 intentos fallidos.' });
      }
      db.execute('UPDATE usuarios SET intentos_fallidos = ? WHERE id = ?', [intentos, user.id], () => {});
      return res.status(401).json({ exito: false, mensaje: `Contrasena incorrecta. Intentos restantes: ${5 - intentos}.` });
    }

    if (!user.verificado) {
      return res.status(403).json({ exito: false, mensaje: 'Debes verificar tu correo electronico antes de entrar.' });
    }

    if (user.mfa_activo) {
      if (!codigoMFA) {
        return res.json({ exito: false, requiereMFA: true, mensaje: 'Ingresa el codigo de 6 digitos de tu autenticador.' });
      }
      const valido = speakeasy.totp.verify({
        secret: user.mfa_secreto,
        encoding: 'base32',
        token: codigoMFA,
        window: 1
      });
      if (!valido) {
        return res.status(401).json({ exito: false, requiereMFA: true, mensaje: 'Codigo de verificacion incorrecto.' });
      }
    }

    db.execute('UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?', [user.id], () => {});

    const tokenJWT = jwt.sign(
      { id: user.id, nombre: user.nombre, email: user.email, rol: user.rol },
      JWT_SECRET,
      { expiresIn: '30m' }
    );

    res.cookie('sesion_token', tokenJWT, {
      httpOnly: true,
      secure: ES_PRODUCCION,
      sameSite: 'strict',
      maxAge: 30 * 60 * 1000
    });

    res.json({
      exito: true,
      nombre: user.nombre,
      email: user.email,
      rol: user.rol
    });
  });
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('sesion_token');
  res.json({ exito: true, mensaje: 'Sesion cerrada.' });
});

app.get('/api/sesion-actual', verificarToken, (req, res) => {
  res.json({
    exito: true,
    usuario: {
      id: req.usuario.id,
      nombre: req.usuario.nombre,
      email: req.usuario.email,
      rol: req.usuario.rol
    }
  });
});

app.post('/api/usuarios/mfa/generar', verificarToken, (req, res) => {
  const secret = speakeasy.generateSecret({ name: `SneakersStore (${req.usuario.email})` });
  db.execute('UPDATE usuarios SET mfa_secreto = ? WHERE id = ?', [secret.base32, req.usuario.id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: 'Error al generar clave MFA.' });
    QRCode.toDataURL(secret.otpauth_url, (qrErr, dataUrl) => {
      if (qrErr) return res.status(500).json({ exito: false, mensaje: 'Error al generar QR.' });
      res.json({ exito: true, qrCode: dataUrl });
    });
  });
});

app.post('/api/usuarios/mfa/activar', verificarToken, (req, res) => {
  const { codigo } = req.body;
  db.execute('SELECT mfa_secreto FROM usuarios WHERE id = ?', [req.usuario.id], (err, results) => {
    if (err || results.length === 0) return res.status(400).json({ exito: false, mensaje: 'Usuario no encontrado.' });
    const ok = speakeasy.totp.verify({
      secret: results[0].mfa_secreto,
      encoding: 'base32',
      token: codigo
    });
    if (!ok) return res.status(400).json({ exito: false, mensaje: 'El codigo ingresado no es valido.' });

    db.execute('UPDATE usuarios SET mfa_activo = TRUE WHERE id = ?', [req.usuario.id], () => {
      res.json({ exito: true, mensaje: 'Autenticacion en dos pasos activada.' });
    });
  });
});
app.get('/api/productos', (req, res) => {
  const sql = 'SELECT id, nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion FROM productos ORDER BY id DESC';
  db.execute(sql, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });

    const lista = results.map(p => ({
      id: p.id,
      nombre: p.nombre || 'Modelo Exclusivo',
      marca: p.marca || 'Sneakers',
      precio: p.precio ? parseFloat(p.precio) : 0,
      precio_oferta: p.precio_oferta ? parseFloat(p.precio_oferta) : 0,
      stock: p.stock || 0,
      url_imagen: p.url_imagen || 'images/nike1.jpg',
      imagen: p.url_imagen || 'images/nike1.jpg',
      categoria: p.categoria || 'Lifestyle',
      descripcion: p.descripcion || `Modelo original ${p.marca || 'Sneakers'}.`,
      etiqueta: (p.stock && p.stock <= 3) ? 'ULTIMOS PARES' : 'DISPONIBLE'
    }));

    res.json(lista);
  });
});

app.put('/api/usuarios/password', verificarToken, async (req, res) => {
  const { nuevaPassword } = req.body;
  if (!nuevaPassword || nuevaPassword.length < 8) {
    return res.status(400).json({ exito: false, mensaje: 'La contrasena debe tener al menos 8 caracteres.' });
  }
  const hash = await bcrypt.hash(nuevaPassword, 10);
  db.execute('UPDATE usuarios SET password = ? WHERE id = ?', [hash, req.usuario.id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, mensaje: 'Contrasena actualizada correctamente.' });
  });
});

app.post('/api/productos/procesar-compra', verificarToken, async (req, res) => {
  const { productosComprados } = req.body;
  if (!productosComprados || !Array.isArray(productosComprados) || productosComprados.length === 0) {
    return res.status(400).json({ exito: false, mensaje: 'El carrito esta vacio.' });
  }

  const comprador = req.usuario.nombre;
  const errores = [];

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
          errores.push(`Stock insuficiente para ${rows[0].nombre}. Disponible: ${stockActual}.`);
          return resolve();
        }

        const nuevoStock = stockActual - cantidad;
        db.execute('UPDATE productos SET stock = ? WHERE id = ?', [nuevoStock, idProducto], (upErr) => {
          if (!upErr) {
            const nota = `${comprador} compro ${cantidad} u. de "${rows[0].nombre}" (ID #${idProducto}). Stock: ${stockActual} -> ${nuevoStock}.`;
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

  res.json({ exito: true, mensaje: 'Compra registrada correctamente.' });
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
    return res.status(400).json({ exito: false, mensaje: 'Datos invalidos.' });
  }
  db.execute('UPDATE usuarios SET rol = ? WHERE id = ?', [nuevoRol, id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, mensaje: 'Rol actualizado.' });
  });
});

app.delete('/api/admin/usuarios/:id', verificarToken, soloAdmin, (req, res) => {
  if (Number(req.params.id) === Number(req.usuario.id)) {
    return res.status(400).json({ exito: false, mensaje: 'No puedes eliminar tu propia cuenta.' });
  }
  db.execute('DELETE FROM usuarios WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, mensaje: 'Usuario eliminado.' });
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
  const sql = 'INSERT INTO productos (nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
  db.execute(sql, [nombre, marca, precio, precio_oferta || 0, stock, url_imagen || 'images/nike1.jpg', categoria || 'Lifestyle', descripcion || ''], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    const nota = `${req.usuario.nombre} registro el modelo "${nombre}" (${stock} u.).`;
    db.execute('INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())', [nota], () => {
      res.json({ exito: true, mensaje: 'Producto registrado.' });
    });
  });
});

app.put('/api/admin/productos/:id', verificarToken, soloAdmin, (req, res) => {
  const { nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion } = req.body;
  const sql = 'UPDATE productos SET nombre = ?, marca = ?, precio = ?, precio_oferta = ?, stock = ?, url_imagen = ?, categoria = ?, descripcion = ? WHERE id = ?';
  db.execute(sql, [nombre, marca, precio, precio_oferta || 0, stock, url_imagen, categoria || 'Lifestyle', descripcion || '', req.params.id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    const nota = `${req.usuario.nombre} actualizo el modelo #${req.params.id}: "${nombre}" (Stock: ${stock} u.).`;
    db.execute('INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())', [nota], () => {
      res.json({ exito: true, mensaje: 'Producto actualizado.' });
    });
  });
});

app.delete('/api/admin/productos/:id', verificarToken, soloAdmin, (req, res) => {
  db.execute('DELETE FROM productos WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    const nota = `${req.usuario.nombre} elimino el producto ID #${req.params.id}.`;
    db.execute('INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())', [nota], () => {
      res.json({ exito: true, mensaje: 'Producto eliminado.' });
    });
  });
});

app.get('/', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor activo en el puerto ${PORT}`);
});
