const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');

const app = express();

// Puerto dinámico asignado por Clever Cloud en producción o 3000 local
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Servir archivos del frontend desde la carpeta 'public'
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

// Pool de conexión optimizado hacia MySQL (Clever Cloud en nube o XAMPP local)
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
  } else {
    console.log('🚀 Conexión exitosa. Sincronizando tablas en Clever Cloud...');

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
        console.error('⚠️ Error al estructurar tablas:', error.message);
      } else {
        console.log('✅ Tablas verificadas en MySQL remota.');
        
        connection.query('SELECT COUNT(*) AS total FROM productos', (err, rows) => {
          if (!err && rows && (rows[0]?.total === 0 || rows.total === 0)) {
           const sqlInsert = "INSERT INTO productos (nombre, marca, precio, stock) VALUES " +
             "('Air Max Pulse 90', 'Nike', 3299.00, 10), " +
             "('Dunk Low Panda', 'Nike', 2599.00, 2), " +
             "('Forum Low Classic', 'Adidas', 2299.00, 15), " +
             "('Air Force 1 Triple White', 'Nike', 2499.00, 20), " +
             "('Samba OG Crystal', 'Adidas', 2199.00, 8), " +
             "('New Balance 550 White Blue', 'New Balance', 2899.00, 1), " +
             "('Air Jordan 1 Retro High Chicago', 'Jordan', 4599.00, 5), " +
             "('Yeezy Boost 350 V2 Bone', 'Adidas', 5299.00, 3), " +
             "('Superstar Core Black', 'Adidas', 1999.00, 12)";

                    // Forzar la limpieza e inserción de la colección completa de 9 artículos
        connection.query('TRUNCATE TABLE productos', (err) => {
          if (err) console.error('Error al vaciar tabla:', err.message);
          
          connection.query(sqlInsert, (error) => {
            if (error) console.error('Error al inyectar catálogo extenso:', error.message);
            else console.log('📦 Colección completa de 9 productos inyectada con éxito.');
          });
        });
      }
      connection.release();
    });
  }
});

// ==========================================
// ENDPOINTS DE LA API (RUTAS ACADÉMICAS)
// ==========================================

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ exito: false, mensaje: 'Campos incompletos' });
  }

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
  if (!nombre || !email || !password) {
    return res.status(400).json({ exito: false, mensaje: 'Por favor, llena todos los campos.' });
  }

  const queryInsert = 'INSERT INTO usuarios (nombre, email, password, rol) VALUES (?, ?, ?, "cliente")';
  db.execute(queryInsert, [nombre, email, password], (err, result) => {
    if (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ exito: false, mensaje: 'El correo electrónico ya está registrado.' });
      }
      return res.status(500).json({ exito: false, mensaje: err.message });
    }
    res.json({ exito: true, nombre, rol: 'cliente' });
  });
});

app.get('/api/admin/stats', (req, res) => {
  const query = `
    SELECT 
      COUNT(*) as total_modelos, 
      SUM(stock) as stock_total, 
      SUM(CASE WHEN stock <= 3 THEN 1 ELSE 0 END) as stock_bajo 
    FROM productos`;
    
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, data: results });
  });
});

app.get('/api/admin/productos', (req, res) => {
  const query = 'SELECT id, nombre, marca, precio, stock FROM productos ORDER BY id DESC';
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, productos: results });
  });
});

app.put('/api/admin/productos/stock', (req, res) => {
  const { id, nuevoStock, usuarioAdmin } = req.body;
  
  db.getConnection((err, connection) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });

    connection.beginTransaction(err => {
      if (err) { connection.release(); return res.status(500).json({ exito: false, mensaje: err.message }); }

      connection.execute('SELECT nombre, stock FROM productos WHERE id = ?', [id], (err, rows) => {
        if (err || rows.length === 0) {
          return connection.rollback(() => { connection.release(); res.status(404).json({ exito: false, mensaje: 'Producto no encontrado' }); });
        }

        const producto = rows[0];
        const stockAnterior = producto.stock;

        connection.execute('UPDATE productos SET stock = ? WHERE id = ?', [nuevoStock, id], (err) => {
          if (err) {
            return connection.rollback(() => { connection.release(); res.status(500).json({ exito: false, mensaje: err.message }); });
          }

          const descripcionBitacora = `${usuarioAdmin} modificó el stock de "${producto.nombre}" (ID: #${id}). De ${stockAnterior} u. a ${nuevoStock} u.`;
          connection.execute('INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())', [descripcionBitacora], (err) => {
            if (err) {
              return connection.rollback(() => { connection.release(); res.status(500).json({ exito: false, mensaje: err.message }); });
            }

            connection.commit(err => {
              if (err) {
                return connection.rollback(() => { connection.release(); res.status(500).json({ exito: false, mensaje: err.message }); });
              }
              connection.release();
              res.json({ exito: true, mensaje: 'Inventario sincronizado con éxito.' });
            });
          });
        });
      });
    });
  });
});

app.get('/api/admin/movimientos', (req, res) => {
  const query = 'SELECT id, descripcion, fecha FROM bitacora ORDER BY id DESC LIMIT 15';
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, movimientos: results });
  });
});

// Enrutamiento final compatible con SPA
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🎯 Servidor corriendo en el puerto dinámico ${PORT}`);
});
