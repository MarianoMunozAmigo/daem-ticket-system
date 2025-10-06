// server.js
import express from "express";
import session from "express-session";
import path from "path";
import cors from "cors";
import { fileURLToPath } from "url";
import pool from "./db.js";

const app = express();
const PORT = process.env.PORT || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// =====================
// 🔧 MIDDLEWARES
// =====================
app.use(
  cors({
    origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

app.use(
  session({
    secret: "daem_secret_key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false,
      httpOnly: true,
      maxAge: 1000 * 60 * 60, // 1 hora
    },
  })
);

// =====================
// 🔐 MIDDLEWARE LOGIN
// =====================
function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ message: "No autorizado" });
  }
  next();
}

// =====================
// 🔑 LOGIN
// =====================
app.post("/api/login", async (req, res) => {
  try {
    const { rut, password } = req.body;

    const [rows] = await pool.query(
      "SELECT * FROM usuarios WHERE rut = ? AND password = ?",
      [rut, password]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: "Credenciales inválidas" });
    }

    const user = rows[0];
    const rol = (user.rol || "").trim().toLowerCase();

    req.session.user = {
      id: user.id,
      nombre: user.nombre,
      rut: user.rut,
      rol,
      establecimiento_id: user.establecimiento_id,
    };

    switch (rol) {
      case "director":
        return res.json({ redirect: "/dashboard.html" });
      case "funcionario":
        return res.json({ redirect: "/funcionario.html" });
      case "admin":
        return res.json({ redirect: "/admin.html" });
      default:
        return res.status(400).json({ message: `Rol desconocido: '${rol}'` });
    }
  } catch (err) {
    console.error("❌ Error en login:", err);
    res.status(500).json({ message: "Error interno del servidor" });
  }
});

// =====================
// 🚪 LOGOUT
// =====================
app.get("/api/logout", (req, res) => {
  req.session.destroy();
  res.json({ message: "Sesión cerrada" });
});

// =====================
// 👤 INFO USUARIO
// =====================
app.get("/api/user", requireLogin, (req, res) => {
  res.json(req.session.user);
});

// =====================
// 🏫 ESTABLECIMIENTOS
// =====================
app.get("/api/establecimientos", requireLogin, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT id, nombre FROM establecimientos");
    res.json(rows);
  } catch (err) {
    console.error("❌ Error cargando establecimientos:", err);
    res.status(500).json({ message: "Error al cargar establecimientos" });
  }
});

// =====================
// 🎫 CREAR TICKET (DIRECTOR)
// =====================
app.post("/api/tickets", requireLogin, async (req, res) => {
  try {
    if (req.session.user.rol !== "director") {
      return res.status(403).json({ message: "Acceso denegado" });
    }

    const {
      nombre_funcionario,
      rut_funcionario,
      cargo,
      funcion,
      fecha_salida,
      hora_salida,
    } = req.body;

    if (
      !nombre_funcionario ||
      !rut_funcionario ||
      !cargo ||
      !funcion ||
      !fecha_salida ||
      !hora_salida
    ) {
      return res.status(400).json({ message: "Faltan campos obligatorios" });
    }

    await pool.query(
      `INSERT INTO tickets 
       (director_id, establecimiento_id, nombre_funcionario, rut_funcionario, cargo, funcion, fecha_salida, hora_salida, estado, creado_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'creado', NOW())`,
      [
        req.session.user.id,
        req.session.user.establecimiento_id,
        nombre_funcionario,
        rut_funcionario,
        cargo,
        funcion,
        fecha_salida,
        hora_salida,
      ]
    );

    res.json({ message: "✅ Ticket creado con éxito" });
  } catch (err) {
    console.error("❌ Error guardando ticket:", err);
    res.status(500).json({ message: "Error al guardar ticket" });
  }
});

// =====================
// 🗂️ LISTAR TICKETS PENDIENTES (FUNCIONARIO)
// =====================
app.get("/api/tickets/pendientes", requireLogin, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT t.id, e.nombre AS establecimiento, t.nombre_funcionario, 
             t.rut_funcionario, t.cargo, t.funcion, 
             t.fecha_salida, t.hora_salida, t.estado, t.creado_en, t.ingresado_en
      FROM tickets t
      JOIN establecimientos e ON t.establecimiento_id = e.id
      ORDER BY t.id DESC
    `);
    res.json(rows);
  } catch (err) {
    console.error("❌ Error obteniendo tickets pendientes:", err);
    res.status(500).json({ error: "Error obteniendo tickets pendientes" });
  }
});

// =====================
// ✅ FUNCIONARIO CAMBIA ESTADO A "INGRESADO"
// =====================
app.post("/api/tickets/:id/ingresar", requireLogin, async (req, res) => {
  try {
    if (req.session.user.rol !== "funcionario") {
      return res.status(403).json({ message: "Acceso denegado" });
    }

    const { id } = req.params;
    await pool.query(
      `UPDATE tickets 
       SET estado = 'ingresado', ingresado_en = NOW() 
       WHERE id = ?`,
      [id]
    );

    res.json({ message: "✅ Ticket ingresado correctamente y hora registrada" });
  } catch (err) {
    console.error("❌ Error actualizando ticket:", err);
    res.status(500).json({ message: "Error al actualizar ticket" });
  }
});

// =====================
// 📊 DASHBOARD DIRECTOR
// =====================
app.get("/dashboard-data", requireLogin, async (req, res) => {
  try {
    if (req.session.user.rol !== "director") {
      return res.status(403).json({ message: "Acceso denegado" });
    }

    const [estRows] = await pool.query(
      "SELECT nombre FROM establecimientos WHERE id = ?",
      [req.session.user.establecimiento_id]
    );

    const [tickets] = await pool.query(
      `SELECT id, nombre_funcionario, rut_funcionario, cargo, funcion,
              fecha_salida, hora_salida, estado, creado_en, ingresado_en
       FROM tickets
       WHERE director_id = ?
       ORDER BY id DESC`,
      [req.session.user.id]
    );

    res.json({
      nombre: req.session.user.nombre,
      rol: req.session.user.rol,
      establecimiento: estRows.length ? estRows[0].nombre : null,
      tickets,
    });
  } catch (err) {
    console.error("❌ Error en dashboard:", err);
    res.status(500).json({ message: "Error al cargar dashboard" });
  }
});

// =====================
// 🧑‍💼 PANEL ADMIN (CORREGIDO)
// =====================
app.get("/admin-data", requireLogin, async (req, res) => {
  if (req.session.user.rol !== "admin") {
    return res.status(403).json({ message: "Acceso denegado" });
  }

  try {
    const [tickets] = await pool.query(`
      SELECT 
        t.id,
        e.nombre AS establecimiento,
        d.nombre AS director_nombre,
        t.nombre_funcionario,
        t.rut_funcionario,
        t.cargo,
        t.funcion,
        t.fecha_salida,
        t.hora_salida,
        t.estado,
        t.creado_en,
        t.ingresado_en
      FROM tickets t
      LEFT JOIN establecimientos e ON t.establecimiento_id = e.id
      LEFT JOIN usuarios d ON t.director_id = d.id
      ORDER BY t.creado_en DESC
    `);

    const [usuarios] = await pool.query(`
      SELECT 
        u.id,
        u.nombre,
        u.rut,
        u.rol,
        u.establecimiento_id,
        e.nombre AS nombre_establecimiento
      FROM usuarios u
      LEFT JOIN establecimientos e ON u.establecimiento_id = e.id
      ORDER BY u.nombre ASC
    `);

    const [establecimientos] = await pool.query(`
      SELECT id, nombre FROM establecimientos ORDER BY nombre ASC
    `);

    res.json({ tickets, usuarios, establecimientos });
  } catch (err) {
    console.error("❌ Error cargando datos del admin:", err);
    res.status(500).json({ message: "Error cargando datos del panel administrador" });
  }
});

// =====================
// ✏️ ACTUALIZAR USUARIO (ADMIN)
// =====================
app.put("/api/usuarios/:id", requireLogin, async (req, res) => {
  if (req.session.user.rol !== "admin") {
    return res.status(403).json({ message: "Acceso denegado" });
  }

  const { id } = req.params;
  const { nombre, rut, password, rol, establecimiento_id } = req.body;

  try {
    const fields = [];
    const values = [];

    if (nombre) { fields.push("nombre = ?"); values.push(nombre); }
    if (rut) { fields.push("rut = ?"); values.push(rut); }
    if (password) { fields.push("password = ?"); values.push(password); }
    if (rol) { fields.push("rol = ?"); values.push(rol); }
    if (establecimiento_id !== undefined) { fields.push("establecimiento_id = ?"); values.push(establecimiento_id || null); }

    if (fields.length === 0) {
      return res.status(400).json({ message: "No se enviaron datos para actualizar" });
    }

    values.push(id);
    await pool.query(`UPDATE usuarios SET ${fields.join(", ")} WHERE id = ?`, values);
    res.json({ message: "✅ Usuario actualizado correctamente" });
  } catch (err) {
    console.error("❌ Error actualizando usuario:", err);
    res.status(500).json({ message: "Error actualizando usuario" });
  }
});

// =====================
// ➕ CREAR USUARIO (ADMIN)
// =====================
app.post("/api/usuarios", requireLogin, async (req, res) => {
  if (req.session.user.rol !== "admin") {
    return res.status(403).json({ message: "Acceso denegado" });
  }

  const { nombre, rut, password, rol, establecimiento_id } = req.body;

  if (!nombre || !rut || !password || !rol) {
    return res.status(400).json({ message: "Faltan campos obligatorios" });
  }

  try {
    await pool.query(
      `INSERT INTO usuarios (nombre, rut, password, rol, establecimiento_id)
       VALUES (?, ?, ?, ?, ?)`,
      [nombre, rut, password, rol, establecimiento_id || null]
    );

    res.json({ message: "✅ Usuario creado correctamente" });
  } catch (err) {
    console.error("❌ Error creando usuario:", err);
    res.status(500).json({ message: "Error creando usuario" });
  }
});

// =====================
// ❌ ELIMINAR USUARIO (ADMIN)
// =====================
app.delete("/api/usuarios/:id", requireLogin, async (req, res) => {
  if (req.session.user.rol !== "admin") {
    return res.status(403).json({ message: "Acceso denegado" });
  }

  const { id } = req.params;

  try {
    await pool.query("DELETE FROM usuarios WHERE id = ?", [id]);
    res.json({ message: "🗑️ Usuario eliminado correctamente" });
  } catch (err) {
    console.error("❌ Error eliminando usuario:", err);
    res.status(500).json({ message: "Error eliminando usuario" });
  }
});

// =====================
// 🚀 INICIAR SERVIDOR
// =====================
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});
