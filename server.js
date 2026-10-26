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
        stock INT NOT NULL,
        imagen VARCHAR(500) DEFAULT 'images/nike1.jpg'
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
      } else {
        console.log('✅ Tablas base verificadas en MySQL remota.');
        
        // Ejecución ordenada: Primero garantizamos que la columna existe en la nube
        const sqlAlterarTabla = "ALTER TABLE productos ADD COLUMN IF NOT EXISTS imagen VARCHAR(500) DEFAULT 'images/nike1.jpg'";
        
        connection.query(sqlAlterarTabla, (alterError) => {
          if (alterError) {
            console.error('⚠️ Aviso en alteración de tabla:', alterError.message);
          } else {
            console.log('🚀 Columna "imagen" asegurada de forma física en Clever Cloud.');
            
            // Verificamos si la tabla está vacía antes de meter los 9 productos bases
            // Esto evita que se borren tus productos nuevos al reiniciar el servidor
            connection.query('SELECT COUNT(*) as total FROM productos', (countErr, countRes) => {
              if (!countErr && countRes[0].total === 0) {
                const sqlInsert = "INSERT INTO productos (id, nombre, marca, precio, stock, imagen) VALUES " +
                  "(3, 'Nike Air Max Pulse', 'Nike', 2500.00, 10, 'images/nike_pulse.jpg'), " +
                  "(1, 'Adidas Street Flex', 'Adidas', 2100.00, 15, 'images/adidas1.jpg'), " +
                  "(2, 'Jordan Street One', 'Jordan', 3200.00, 8, 'images/jordan_one.jpg'), " +
                  "(4, 'Nike Pulse Red', 'Nike', 2400.00, 12, 'images/nike1.jpg'), " +
                  "(5, 'Nike Revolution Volt', 'Nike', 1900.00, 20, 'images/Nike air max.jpg'), " +
                  "(6, 'Nike Revolution Runner', 'Nike', 1900.00, 5, 'images/nike_revolution.jpg'), " +
                  "(7, 'Nike Court Classic', 'Nike', 1800.00, 14, 'images/nike2.jpg'), " +
                  "(8, 'Puma Caracal White', 'Puma', 2200.00, 7, 'images/puma.jpg'), " +
                  "(9, 'Puma Flex Black', 'Puma', 2150.00, 11, 'images/puma_flex.jpg')";

                connection.query(sqlInsert, (insErr) => {
                  if (insErr) console.error('Error al inyectar catálogo inicial:', insErr.message);
                  else console.log('📦 Colección base de 9 productos inicializada con éxito.');
                });
              } else {
                console.log('ℹ️ El catálogo ya contiene registros. Saltando inyección inicial.');
              }
            });
          }
        });
      }
      connection.release();
    });
  }
});
// ==========================================================================
// RUTAS PÚBLICAS (AUTENTICACIÓN Y CATÁLOGO DE LA TIENDA CLIENTE)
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
  const query = 'SELECT id, nombre, marca, precio, stock, imagen FROM productos ORDER BY id DESC';
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    
    const productosMapeados = results.map(p => {
      let nombreLimpio = p.nombre ? String(p.nombre).toLowerCase().trim() : "";
      let marcaLimpia = p.marca ? String(p.marca).toLowerCase().trim() : "";
      let rutaImagen = p.imagen || "images/nike1.jpg";

      // FILTRO INTELIGENTE: Si es una URL real de internet, no le aplica ningún else if local
      if (!rutaImagen.startsWith("http://") && !rutaImagen.startsWith("https://") && !rutaImagen.startsWith("www.")) {
        if (nombreLimpio === "puma" || nombreLimpio.includes("caracal white")) {
          rutaImagen = "images/puma.jpg";
        } else if (nombreLimpio.includes("flex black")) {
          rutaImagen = "images/puma_flex.jpg";
        } else if (nombreLimpio.includes("court classic")) {
          rutaImagen = "images/nike2.jpg";
        } else if (nombreLimpio.includes("air max pulse")) {
          rutaImagen = "images/nike_pulse.jpg";
        } else if (nombreLimpio.includes("revolution runner")) {
          rutaImagen = "images/nike_revolution.jpg";
        } else if (nombreLimpio.includes("revolution volt")) {
          rutaImagen = "images/Nike air max.jpg";
        } else if (nombreLimpio === "nike" || nombreLimpio.includes("pulse red")) { 
          rutaImagen = "images/nike1.jpg";
        } else if (nombreLimpio.includes("street flex") || marcaLimpia.includes("adidas")) {
          rutaImagen = "images/adidas1.jpg";
        } else if (nombreLimpio.includes("street one") || marcaLimpia.includes("jordan")) {
          rutaImagen = "images/jordan_one.jpg";
        }
      }

      return {
        id: p.id,
        nombre: p.nombre || "Modelo Exclusivo",
        precio: p.precio ? parseFloat(p.precio) : 0.00,
        imagen: rutaImagen, 
        categoria: "Lifestyle",
        descripcion: `Modelo exclusivo de la marca ${p.marca || 'Sneakers'}. Stock disponible: ${p.stock || 0} u.`,
        etiqueta: (p.stock && p.stock <= 3) ? "¡ÚLTIMOS PARES!" : "SNEAKERS"
      };
    });
    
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
// RUTAS ADMINISTRATIVAS (KPIS, SECCIONES Y GESTIÓN CRUD PRO UNIFICADO)
// ==========================================================================
app.get('/api/admin/stats', (req, res) => {
  const query = `SELECT COUNT(*) as total_modelos, SUM(stock) as stock_total, SUM(CASE WHEN stock <= 3 THEN 1 ELSE 0 END) as stock_bajo FROM productos`;
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, data: results });
  });
});

app.get('/api/admin/productos', (req, res) => {
  const query = 'SELECT * FROM productos ORDER BY id DESC';
  db.execute(query, [], (err, results) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    
    const productosNormalizados = results.map(p => ({
      id: p.id,
      nombre: p.nombre, 
      marca: p.marca || 'Sneakers',
      precio: p.precio ? parseFloat(p.precio) : 0.00,
      stock: p.stock !== undefined ? p.stock : 0,
      imagen: p.imagen || 'images/nike1.jpg'
    }));

    res.json({ exito: true, productos: productosNormalizados });
  });
});
app.get('/api/admin/reparar-base-datos', (req, res) => {
  const sqlMigracion = "ALTER TABLE productos ADD COLUMN IF NOT EXISTS imagen VARCHAR(500) DEFAULT 'images/nike1.jpg'";
  
  db.query(sqlMigracion, (err, result) => {
    if (err) {
      console.error("❌ Error al inyectar columna:", err.message);
      return res.status(500).json({ exito: false, mensaje: "Error de base de datos: " + err.message });
    }
    console.log("✅ Columna 'imagen' verificada e insertada con éxito en la nube.");
    res.json({ exito: true, mensaje: "Sincronización exitosa. La columna 'imagen' ha sido inyectada en Clever Cloud." });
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

// ==========================================================================
// ENDPOINT DE MANTENIMIENTO: FORZAR ID DIEZ DESACTIVANDO CANDADOS DE MYSQL
// ==========================================================================
app.get('/api/admin/corregir-id-diez', (req, res) => {
  // 1. Apagamos de forma estricta los candados de llaves foráneas y borramos residuos del ID 10
  db.query("SET FOREIGN_KEY_CHECKS = 0", (errKey) => {
    if (errKey) console.error("Error al apagar candados:", errKey.message);

    db.query("DELETE FROM productos WHERE id = 10", (delErr) => {
      if (delErr) console.error("Aviso al vaciar ID 10:", delErr.message);

      // 2. Modificamos cualquier ID alto (sea 14, 15, 20 o 22) al ID 10 de forma obligatoria
      const sqlUpdateId = "UPDATE productos SET id = 10 WHERE id >= 11";
      
      db.query(sqlUpdateId, (err, result) => {
        if (err) {
          console.error("❌ Error en MySQL reajuste:", err.message);
          // Volvemos a encender candados por seguridad antes de salir si truena
          db.query("SET FOREIGN_KEY_CHECKS = 1");
          return res.status(500).json({ exito: false, mensaje: err.message });
        }
        
        // 3. Reajustamos el puntero para futuros registros y volvemos a encender los candados
        db.query("ALTER TABLE productos AUTO_INCREMENT = 11", (alterErr) => {
          if (alterErr) console.error("Aviso puntero:", alterErr.message);
          
          db.query("SET FOREIGN_KEY_CHECKS = 1", (errKeyOn) => {
            console.log("✅ Base de datos de Clever Cloud alineada al 100%.");
            res.json({ exito: true, mensaje: "¡Éxito rotundo! Los candados fueron saltados y el producto se alineó físicamente al ID #10." });
          });
        });
      });
    });
  });
});

// 🌟 (PUT):
app.put('/api/admin/productos/:id', (req, res) => {
  const { id } = req.params;
  const { nombre, marca, precio, stock, imagen, usuarioAdmin } = req.body;

  
  const queryConImagen = 'UPDATE productos SET nombre = ?, marca = ?, precio = ?, stock = ?, imagen = ? WHERE id = ?';
  
  db.execute(queryConImagen, [nombre, marca, precio, stock, imagen, id], (err, result) => {
    if (err && (err.message.includes('Unknown column') || err.code === 'ER_BAD_FIELD_ERROR')) {
      console.warn("⚠️ Clever Cloud no tiene la columna 'imagen'. Ejecutando actualización de respaldo...");
      
      
      const querySinImagen = 'UPDATE productos SET nombre = ?, marca = ?, precio = ?, stock = ? WHERE id = ?';
      return db.execute(querySinImagen, [nombre, marca, precio, stock, id], (errSin, resSin) => {
        if (errSin) return res.status(500).json({ exito: false, mensaje: errSin.message });
        
        finalizarBitacoraModificacion(id, nombre, stock, precio, usuarioAdmin, res);
      });
    }

    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    finalizarBitacoraModificacion(id, nombre, stock, precio, usuarioAdmin, res);
  });
});

function finalizarBitacoraModificacion(id, nombre, stock, precio, usuarioAdmin, res) {
  const descripcionBitacora = `${usuarioAdmin || 'Admin'} modificó el calzado #${id}: "${nombre}" (Stock: ${stock} u., Precio: $${precio}).`;
  const sqlBitacora = 'INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())';
  db.execute(sqlBitacora, [descripcionBitacora], (logErr) => {
    if (logErr) console.error('Error en bitácora:', logErr.message);
    res.json({ exito: true, mensaje: 'Producto e historial actualizados con éxito.' });
  });
}

// 🌟  (POST):
app.post('/api/admin/productos', (req, res) => {
  const { nombre, marca, precio, stock, imagen, usuarioAdmin } = req.body;
  if (!nombre || !marca || precio === undefined || stock === undefined) {
    return res.status(400).json({ exito: false, mensaje: "Campos incompletos." });
  }

 
  const sqlInsertProd = "INSERT INTO productos (nombre, marca, precio, stock, imagen) VALUES (?, ?, ?, ?, ?)";
  db.execute(sqlInsertProd, [nombre, marca, precio, stock, imagen || 'images/nike1.jpg'], (err, result) => {
    
    if (err && (err.message.includes('Unknown column') || err.code === 'ER_BAD_FIELD_ERROR')) {
      console.warn("⚠️ Clever Cloud no tiene la columna 'imagen'. Registrando producto sin columna imagen...");
      
  
      const sqlInsertSinImagen = "INSERT INTO productos (nombre, marca, precio, stock) VALUES (?, ?, ?, ?)";
      return db.execute(sqlInsertSinImagen, [nombre, marca, precio, stock], (errSin, resSin) => {
        if (errSin) return res.status(500).json({ exito: false, mensaje: errSin.message });
        finalizarBitacoraInsercion(nombre, marca, stock, usuarioAdmin, res);
      });
    }

    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    finalizarBitacoraInsercion(nombre, marca, stock, usuarioAdmin, res);
  });
});

function finalizarBitacoraInsercion(nombre, marca, stock, usuarioAdmin, res) {
  const notaAuditoria = `${usuarioAdmin || 'Admin'} dio de alta un nuevo modelo en el catálogo: "${nombre}" de la marca ${marca} con ${stock} u.`;
  const sqlLog = "INSERT INTO bitacora (descripcion, fecha) VALUES (?, NOW())";
  db.execute(sqlLog, [notaAuditoria], (logErr) => {
    if (logErr) console.error("Error al registrar bitácora:", logErr.message);
    res.json({ exito: true, mensaje: "Producto registrado correctamente." });
  });
}

app.delete('/api/admin/usuarios/:id', (req, res) => {
  const { id } = req.params;
  const sqlDeleteUser = "DELETE FROM usuarios WHERE id = ?";
  db.execute(sqlDeleteUser, [id], (err, result) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    if (result.affectedRows === 0) return res.status(404).json({ exito: false, mensaje: "El registro no existe." });
    res.json({ exito: true, mensaje: "Cuenta de cliente removida con éxito de la nube." });
  });
});

app.delete('/api/admin/productos/:id', (req, res) => {
  const { id } = req.params;
  const queryDelete = 'DELETE FROM productos WHERE id = ?';
  db.execute(queryDelete, [id], (err, result) => {
    if (err) return res.status(500).json({ exito: false, mensaje: err.message });
    res.json({ exito: true, mensaje: "Producto eliminado correctamente de MySQL." });
  });
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🎯 Servidor corriendo en el puerto dinámico ${PORT}`);
});
