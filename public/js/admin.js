const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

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
    console.error('❌ Error crítico al conectar con el servidor de base de datos:', err.message);
  } else {
    console.log('🚀 Conexión exitosa. Sincronizando catálogo en el servidor...');

    // SE AGREGA LA COLUMNA precio_oferta EN LA ESTRUCTURA INICIAL AUTOMATIZADA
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
        precio_oferta DECIMAL(10,2) DEFAULT NULL,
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
        console.error('⚠️ Error al estructurar almacenamiento base:', error.message);
      } else {
        console.log('✅ Estructuras de datos validadas.');
        
        const sqlInsert = "INSERT INTO productos (id, nombre, marca, precio, precio_oferta, stock) VALUES " +
          "(3, 'Nike Air Max Pulse', 'Nike', 2500.00, NULL, 10), " +
          "(1, 'Adidas Street Flex', 'Adidas', 2100.00, NULL, 15), " +
          "(2, 'Jordan Street One', 'Jordan', 3200.00, NULL, 8), " +
          "(4, 'Nike Pulse Red', 'Nike', 2400.00, NULL, 12), " +
          "(5, 'Nike Revolution Volt', 'Nike', 1900.00, NULL, 20), " +
          "(6, 'Nike Revolution Runner', 'Nike', 1900.00, NULL, 5), " +
          "(7, 'Nike Court Classic', 'Nike', 1800.00, NULL, 14), " +
          "(8, 'Puma Caracal White', 'Puma', 2200.00, NULL, 7), " +
          "(9, 'Puma Flex Black', 'Puma', 2150.00, NULL, 11)";

        connection.query('TRUNCATE TABLE productos', (err) => {
          if (err) console.error('Error al actualizar registros antiguos:', err.message);
          
          connection.query(sqlInsert, (error) => {
            if (error) console.error('Error al inyectar catálogo extenso:', error.message);
            else console.log('📦 Colección completa de 9 productos sincronizada con éxito.');
          });
        });
      }
      connection.release();
    });
  }
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ exito: false, mensaje: 'Campos incompletos' });

  const query = 'SELECT nombre, rol FROM usuarios WHERE email = ? AND password = ?';
  db.execute(query, [email, password], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    if (results.length > 0) {
      res.json({ exito: true, nombre: results[0].nombre, rol: results[0].rol });
    } else {
      res.status(401).json({ exito: false, mensaje: 'Usuario o contraseña incorrectos.' });
    }
  });
});

app.post('/api/register', (req, res) => {
  const { nombre, email, password } = req.body;
  if (!nombre || !email || !password) return res.status(400).json({ exito: false, mensaje: 'Por favor, llena todos los campos.' });

  const queryInsert = 'INSERT INTO usuarios (nombre, email, password, rol) VALUES (?, ?, ?, "cliente")';
  db.execute(queryInsert, [nombre, email, password], (err) => {
    if (err) {
      if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ exito: false, mensaje: 'El correo electrónico ya está registrado.' });
      return res.status(500).json({ exito: false, mensaje: err.message });
    }
    res.json({ exito: true, nombre, rol: 'cliente' });
  });
});

app.get('/api/admin/stats', (req, res) => {
  const query = `SELECT COUNT(*) as total_modelos, SUM(stock) as stock_total, SUM(CASE WHEN stock <= 3 THEN 1 ELSE 0 END) as stock_bajo FROM productos`;
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, data: results[0] });
  });
});
app.get('/api/admin/productos', (req, res) => {
  // Sincroniza e incluye el precio_oferta en la respuesta de la lista
  const query = 'SELECT id, nombre, marca, precio, precio_oferta, stock FROM productos ORDER BY id DESC';
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, productos: results });
  });
});

app.get('/api/admin/movimientos', (req, res) => {
  const query = 'SELECT id, descripcion, fecha FROM bitacora ORDER BY id DESC LIMIT 15';
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, movimientos: results });
  });
});

app.get('/api/admin/usuarios', (req, res) => {
  const query = 'SELECT id, nombre, email, rol FROM usuarios ORDER BY id DESC';
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, usuarios: results });
  });
});

// COMPLETAMENTE ACTUALIZADO: GUARDA SIMULTÁNEAMENTE STOCK, PRECIO REGULAR Y PRECIOS DE OFERTA EN BITÁCORA LIMPIA
app.put('/api/admin/productos/stock', (req, res) => {
  const { id, nuevoStock, nuevoPrecio, nuevaOferta, usuarioAdmin } = req.body;
  if (id === undefined || nuevoStock === undefined || nuevoPrecio === undefined) {
    return res.status(400).json({ exito: false, mensaje: 'Datos insuficientes.' });
  }

  const sqlGet = 'SELECT nombre, stock, precio, precio_oferta FROM productos WHERE id = ?';
  db.execute(sqlGet, [id], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    if (results.length === 0) return res.status(404).json({ exito: false, mensaje: 'Producto no encontrado.' });

    const producto = results[0];
    const notaOfertaAnterior = producto.precio_oferta ? `$${producto.precio_oferta}` : 'Ninguna';
    const notaOfertaNueva = nuevaOferta ? `$${nuevaOferta}` : 'Ninguna';

    // Texto descriptivo premium libre de tecnicismos para el reporte histórico
    const descripcionBitacora = `${usuarioAdmin} actualizó el producto "${producto.nombre}" (ID: #${id}). Existencias: de ${producto.stock} a ${nuevoStock} u. Precio: de $${producto.precio} a $${nuevoPrecio}. Oferta: de ${notaOfertaAnterior} a ${notaOfertaNueva}.`;

    const sqlUpdate = 'UPDATE productos SET stock = ?, precio = ?, precio_oferta = ? WHERE id = ?';
    db.execute(sqlUpdate, [nuevoStock, nuevoPrecio, nuevaOferta, id], (err) => {
      if (err) return res.status(500).json({ exito: false, mensaje: err.message });

      const sqlBitacora = 'INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())';
      db.execute(sqlBitacora, [descripcionBitacora], (err) => {
        if (err) return res.status(500).json({ exito: false, mensaje: err.message });
        res.json({ exito: true, mensaje: 'Cambios registrados e historial actualizado.' });
      });
    });
  });
}); 

app.put('/api/admin/usuarios/rol', (req, res) => {
  const { id, nuevoRol } = req.body;
  if (!id || !nuevoRol) return res.status(400).json({ exito: false, mensaje: 'Datos incompletos.' });
  if (nuevoRol !== 'admin' && nuevoRol !== 'cliente') return res.status(400).json({ exito: false, mensaje: 'Rol no válido.' });

  const sqlUpdateRol = 'UPDATE usuarios SET rol = ? WHERE id = ?';
  db.execute(sqlUpdateRol, [nuevoRol, id], (err, result) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    if (result.affectedRows === 0) return res.status(404).json({ exito: false, mensaje: 'Usuario no encontrado.' });
    res.json({ exito: true, mensaje: 'Rango de cuenta actualizado correctamente.' });
  });
});

app.post('/api/admin/productos', (req, res) => {
  const { nombre, marca, precio, stock, usuarioAdmin } = req.body;
  if (!nombre || !marca || precio === undefined || stock === undefined) return res.status(400).json({ exito: false, mensaje: "Campos incompletos." });

  const sqlInsertProd = "INSERT INTO productos (nombre, marca, precio, stock) VALUES (?, ?, ?, ?)";
  db.execute(sqlInsertProd, [nombre, marca, precio, stock], (err, result) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });

    const notaAuditoria = `${usuarioAdmin} registró un nuevo modelo en el catálogo: "${nombre}" de la marca ${marca} con ${stock} u. iniciales.`;
    const sqlLog = "INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())";
    
    db.execute(sqlLog, [notaAuditoria], (logErr) => {
      if (logErr) console.error("Error al registrar bitácora:", logErr.message);
      res.json({ exito: true, mensaje: "Producto e historial registrados correctamente." });
    });
  });
});

app.put('/api/usuarios/password', (req, res) => {
  const { email, nuevaPassword } = req.body;
  if (!email || !nuevaPassword) return res.status(400).json({ exito: false, mensaje: "Datos insuficientes." });

  const sqlUpdatePass = "UPDATE usuarios SET password = ? WHERE email = ?";
  db.execute(sqlUpdatePass, [nuevaPassword, email], (err, result) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    if (result.affectedRows === 0) return res.status(404).json({ exito: false, mensaje: "La cuenta no existe." });
    res.json({ exito: true, mensaje: "Contraseña actualizada con éxito." });
  });
});

app.delete('/api/admin/usuarios/:id', (req, res) => {
  const { id } = req.params;
  const sqlDeleteUser = "DELETE FROM usuarios WHERE id = ?";
  db.execute(sqlDeleteUser, [id], (err, result) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    if (result.affectedRows === 0) return res.status(404).json({ exito: false, mensaje: "El registro no existe." });
    res.json({ exito: true, mensaje: "Cuenta de cliente removida con éxito del sistema." });
  });
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🎯 Servidor activo operando en el puerto ${PORT}`);
});
