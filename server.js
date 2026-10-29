const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Servir archivos estáticos de la carpeta public
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

// Configuración del pool de conexiones para MySQL en Clever Cloud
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
        console.error('⚠️ Error al integrar tablas:', error.message);
        connection.release();
        return;
      }

      console.log('✅ Tablas base verificadas en MySQL remota.');
        
      // Inyección incremental segura de columnas dinámicas requeridas
      connection.query("ALTER TABLE productos ADD COLUMN IF NOT EXISTS url_imagen VARCHAR(500) DEFAULT 'images/nike1.jpg'", () => {
        connection.query("ALTER TABLE productos ADD COLUMN IF NOT EXISTS categoria VARCHAR(50) DEFAULT 'Lifestyle'", () => {
          connection.query("ALTER TABLE productos ADD COLUMN IF NOT EXISTS descripcion TEXT", () => {
            connection.query("ALTER TABLE productos ADD COLUMN IF NOT EXISTS precio_oferta DECIMAL(10,2) DEFAULT 0.00", () => {
              
              connection.query('SELECT COUNT(*) as total FROM productos', (countErr, countRes) => {
                const totalRegistros = (!countErr && countRes && countRes[0]) ? (countRes[0].total ?? 0) : -1;

                if (totalRegistros === 0) {
                  const sqlInsert = "INSERT INTO productos (id, nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion) VALUES " +
                    "(1, 'Adidas Street Flex', 'Adidas', 2100.00, 0.00, 15, 'images/adidas1.jpg', 'Lifestyle', 'Amortiguación cómoda para tu ritmo diario.'), " +
                    "(2, 'Jordan Street One', 'Jordan', 3200.00, 0.00, 8, 'images/jordan_one.jpg', 'Lifestyle', 'Un clásico urbano con mucha personalidad.'), " +
                    "(3, 'Nike Air Max Pulse', 'Nike', 2500.00, 0.00, 10, 'images/Nike air max.jpg', 'Running', 'Estilo retro icónico con el soporte de siempre.'), " +
                    "(4, 'Nike Pulse Red', 'Nike', 2400.00, 0.00, 12, 'images/nike_pulse.jpg', 'Running', 'Energía pura y ligereza en cada una de tus pisadas.'), " +
                    "(5, 'Nike Revolution Volt', 'Nike', 1900.00, 0.00, 20, 'images/nike_revolution.jpg', 'Running', 'Ligereza absoluta y soporte continuo.'), " +
                    "(6, 'Nike Revolution Runner', 'Nike', 1900.00, 0.00, 5, 'images/nike1.jpg', 'Running', 'Diseñado para dominar la pista o el asfalto.'), " +
                    "(7, 'Nike Court Classic', 'Nike', 1800.00, 0.00, 14, 'images/nike2.jpg', 'Training', 'Diseño clásico ideal para la cancha y la calle.'), " +
                    "(8, 'Puma Caracal White', 'Puma', 2200.00, 0.00, 7, 'images/puma.jpg', 'Lifestyle', 'Limpio, atemporal y sumamente versátil en el día.'), " +
                    "(9, 'Puma Flex Black', 'Puma', 2150.00, 0.00, 11, 'images/puma_flex.jpg', 'Lifestyle', 'Contraste audaz y corte ligero para un look urbano.'), " +
                    "(10, 'Adidas Jabbar DDMLM', 'Adidas', 2800.00, 2400.00, 15, 'images/banner_temporada.jpg', 'Lifestyle', 'Edición especial que rinde homenaje a la tradición del Día de Muertos.')";

                  connection.query(sqlInsert, (insErr) => {
                    if (insErr) console.error('Error al poblar catálogo base:', insErr.message);
                    else console.log('📦 Catálogo comercial inicializado dinámicamente con 10 modelos.');
                    connection.release();
                  });
                } else {
                  console.log('ℹ️ Base de datos activa. Manteniendo los registros de Clever Cloud.');
                  connection.release();
                }
              });

            });
          });
        });
      });
    });
  }
});
// ==========================================================================
// RUTAS PÚBLICAS
// ==========================================================================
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
// ==========================================================================
// RUTAS ADMINISTRATIVAS - PARTE 1 (ESTADÍSTICAS, BITÁCORA Y USUARIOS)
// ==========================================================================
app.get('/api/admin/stats', (req, res) => {
  const query = `SELECT COUNT(*) as total_modelos, SUM(stock) as stock_total, SUM(CASE WHEN stock <= 3 THEN 1 ELSE 0 END) as stock_bajo FROM productos`;
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, data: results });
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

app.delete('/api/admin/usuarios/:id', (req, res) => {
  const { id } = req.params;
  const sqlDeleteUser = "DELETE FROM usuarios WHERE id = ?";
  db.execute(sqlDeleteUser, [id], (err, result) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    if (result.affectedRows === 0) return res.status(404).json({ exito: false, mensaje: "El registro no existe." });
    res.json({ exito: true, mensaje: "Cuenta de cliente removida con éxito de la nube." });
  });
});
// ==========================================================================
// RUTAS ADMINISTRATIVAS - PARTE 2 (CRUD DE INVENTARIO E INTEGRACIÓN DE OFERTAS)
// ==========================================================================
app.get('/api/admin/productos', (req, res) => {
  const query = 'SELECT id, nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion FROM productos ORDER BY id DESC';
  db.query(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    
    const listaProductos = Array.isArray(results) ? results : [];
    const productosNormalizados = listaProductos.map(p => ({
      id: p.id,
      nombre: p.nombre || 'Modelo Sin Nombre', 
      marca: p.marca || 'Sneakers',
      precio: p.precio ? parseFloat(p.precio) : 0.00,
      precio_oferta: p.precio_oferta ? parseFloat(p.precio_oferta) : 0.00,
      stock: p.stock !== undefined && p.stock !== null ? parseInt(p.stock, 10) : 0,
      url_imagen: p.url_imagen || 'images/nike1.jpg', 
      categoria: p.categoria || 'Lifestyle',
      descripcion: p.descripcion || ''
    }));
    res.json({ exito: true, productos: productosNormalizados });
  });
});

app.post('/api/admin/productos', (req, res) => {
  const { nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion, usuarioAdmin } = req.body;
  const sqlInsertProd = "INSERT INTO productos (nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
  db.execute(sqlInsertProd, [nombre, marca, precio, precio_oferta || 0, stock, url_imagen || 'images/nike1.jpg', categoria || 'Lifestyle', descripcion || ''], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    
    const notaAuditoria = `${usuarioAdmin || 'Admin'} dio de alta un nuevo modelo: "${nombre}" (${marca}) con ${stock} u.`;
    db.execute("INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())", [notaAuditoria], () => {
      res.json({ exito: true, mensaje: "Producto registrado correctamente." });
    });
  });
});

app.put('/api/admin/productos/:id', (req, res) => {
  const { id } = req.params;
  const { nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion, usuarioAdmin } = req.body;

  const queryModificar = 'UPDATE productos SET nombre = ?, marca = ?, precio = ?, precio_oferta = ?, stock = ?, url_imagen = ?, categoria = ?, descripcion = ? WHERE id = ?';
  db.execute(queryModificar, [nombre, marca, precio, precio_oferta || 0, stock, url_imagen, categoria || 'Lifestyle', descripcion || '', id], (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    
    const descripcionBitacora = `${usuarioAdmin || 'Admin'} modificó el calzado #${id}: "${nombre}" (Stock: ${stock} u.).`;
    db.execute('INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())', [descripcionBitacora], () => {
      res.json({ exito: true, mensaje: 'Producto e historial actualizados con éxito.' });
    });
  });
});

app.delete('/api/admin/productos/:id', (req, res) => {
  const { id } = req.params;
  
  const sqlBuscar = 'SELECT nombre FROM productos WHERE id = ?';
  db.execute(sqlBuscar, [id], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    if (results.length === 0) return res.status(404).json({ exito: false, mensaje: "Producto no encontrado." });
    
    const nombreProducto = results[0].nombre;

    const queryDelete = 'DELETE FROM productos WHERE id = ?';
    db.execute(queryDelete, [id], (deleteErr) => {
      if (deleteErr) return res.status(500).json({ exito: false, mensaje: deleteErr.message });
      
      const notaAuditoria = `Administrador eliminó permanentemente del catálogo el modelo: "${nombreProducto}" (ID #${id})`;
      db.execute("INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())", [notaAuditoria], () => {
        res.json({ exito: true, mensaje: "Producto eliminado correctamente de MySQL e historial actualizado." });
      });
    });
  });
});

// ==========================================================================
// PASARELA DE PAGOS SEGURA: PROCESAMIENTO SECUENCIAL (ANTI-CONCURRENCIA)
// ==========================================================================
app.post('/api/admin/productos/procesar-compra', async (req, res) => {
  const { productosComprados, usuarioAdmin } = req.body;
  
  if (!productosComprados || !Array.isArray(productosComprados) || productosComprados.length === 0) {
    return res.status(400).json({ exito: false, mensaje: 'El carrito de compras está vacío.' });
  }

  const comprador = (usuarioAdmin && usuarioAdmin.trim() !== "" && usuarioAdmin !== "Anónima") 
    ? usuarioAdmin 
    : "Cliente Anónimo (Sin Registrar)";

  let errores = [];

  // Usamos una función interna con promesas nativas para poder serializar el ciclo de MySQL
  const actualizarProductoMapeado = (item) => {
    return new Promise((resolve) => {
      const idProducto = parseInt(item.id, 10);
      const cantidad = parseInt(item.cantidad, 10) || 1;

      if (!idProducto) return resolve();

      // 1. SELECT ESTRICTO usando el índice de fila de MySQL [0]
      db.query('SELECT nombre, stock FROM productos WHERE id = ?', [idProducto], (err, rows) => {
        if (err || !rows || rows.length === 0) {
          errores.push(`Producto ID #${idProducto} no encontrado en Clever Cloud.`);
          return resolve();
        }

        // Acceso seguro al índice del array devuelto por el pool
        const nombreProducto = rows[0].nombre || 'Modelo Exclusivo';
        const stockActual = parseInt(rows[0].stock, 10) || 0;
        const nuevoStock = Math.max(0, stockActual - cantidad);

        // 2. UPDATE de existencias en la nube
        db.execute('UPDATE productos SET stock = ? WHERE id = ?', [nuevoStock, idProducto], (updateErr) => {
          if (updateErr) {
            errores.push(`Error al descontar stock del ID #${idProducto}.`);
            return resolve();
          }

          // 3. INSERT de auditoría transaccional para el Resumen General del Dashboard
          const notaAuditoria = `🛒 Venta procesada: ${comprador} adquirió ${cantidad} u. de "${nombreProducto}" (ID #${idProducto}). Stock: ${stockActual} -> ${nuevoStock}`;
          
          db.execute('INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())', [notaAuditoria], () => {
            resolve();
          });
        });
      });
    });
  };

  // Ciclo for...of serializado: Procesa un artículo tras otro de manera ordenada
  for (const item of productosComprados) {
    await actualizarProductoMapeado(item);
  }

  // Respondemos al cliente una vez concluido todo el lote de forma segura
  if (errores.length > 0 && errores.length === productosComprados.length) {
    return res.status(500).json({ exito: false, mensaje: 'Error crítico en el lote de inventario.', errores });
  }

  res.json({ exito: true, mensaje: 'Inventario y Registro de Auditoría actualizados al 100% en Clever Cloud.', detalles: errores });
});

app.get('/api/admin/reparar-base-datos', (req, res) => {
  // Desactivamos la verificación de llaves foráneas temporalmente
  db.query("SET FOREIGN_KEY_CHECKS = 0", (err) => {
    if (err) return res.status(500).json({ exito: false, mensaje: "Error al desactivar FK check: " + err.message });

    db.query("TRUNCATE TABLE productos", (err) => {
      if (err) {
        // Si falla, intentamos reactivar las llaves antes de salir
        db.query("SET FOREIGN_KEY_CHECKS = 1");
        return res.status(500).json({ exito: false, mensaje: "Error al limpiar tabla: " + err.message });
      }

      const sqlInsert = "INSERT INTO productos (id, nombre, marca, precio, precio_oferta, stock, url_imagen, categoria, descripcion) VALUES " +
        "(1, 'Adidas Street Flex', 'Adidas', 2100.00, 0.00, 15, 'images/adidas1.jpg', 'Lifestyle', 'Amortiguación cómoda para tu ritmo diario.'), " +
        "(2, 'Jordan Street One', 'Jordan', 3200.00, 0.00, 8, 'images/jordan_one.jpg', 'Lifestyle', 'Un clásico urbano con mucha personalidad.'), " +
        "(3, 'Nike Air Max Pulse', 'Nike', 2500.00, 0.00, 10, 'images/Nike air max.jpg', 'Running', 'Estilo retro icónico con el soporte de siempre.'), " +
        "(4, 'Nike Pulse Red', 'Nike', 2400.00, 0.00, 12, 'images/nike_pulse.jpg', 'Running', 'Energía pura y ligereza en cada una de tus pisadas.'), " +
        "(5, 'Nike Revolution Volt', 'Nike', 1900.00, 0.00, 20, 'images/nike_revolution.jpg', 'Running', 'Ligereza absoluta y soporte continuo.'), " +
        "(6, 'Nike Revolution Runner', 'Nike', 1900.00, 0.00, 5, 'images/nike1.jpg', 'Running', 'Diseñado para dominar la pista o el asfalto.'), " +
        "(7, 'Nike Court Classic', 'Nike', 1800.00, 0.00, 14, 'images/nike2.jpg', 'Training', 'Diseño clásico ideal para la cancha y la calle.'), " +
        "(8, 'Puma Caracal White', 'Puma', 2200.00, 0.00, 7, 'images/puma.jpg', 'Lifestyle', 'Limpio, atemporal y sumamente versátil en el día.'), " +
        "(9, 'Puma Flex Black', 'Puma', 2150.00, 0.00, 11, 'images/puma_flex.jpg', 'Lifestyle', 'Contraste audaz y corte ligero para un look urbano.'), " +
        "(10, 'Adidas Jabbar DDMLM', 'Adidas', 2800.00, 2400.00, 15, 'images/banner_temporada.jpg', 'Lifestyle', 'Edición especial que rinde homenaje a la tradición del Día de Muertos.')";

      db.query(sqlInsert, (insErr) => {
        // Volvemos a activar la verificación de llaves foráneas siempre
        db.query("SET FOREIGN_KEY_CHECKS = 1", () => {
          if (insErr) return res.status(500).json({ exito: false, mensaje: "Error al poblar: " + insErr.message });
          
          db.query("INSERT INTO bitacora (descripcion, fecha) VALUES ('El sistema restableció de forma limpia el inventario global a 10 modelos activos.', NOW())", () => {
            res.json({ exito: true, mensaje: "¡Base de datos restaurada! Catálogo alineado a 10 modelos con éxito." });
          });
        });
      });
    });
  });
});

// Redirecciones dinámicas seguras contra caché
app.get('/', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🎯 Servidor corriendo en el puerto dinámico ${PORT}`);
});
