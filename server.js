// server.js
// Backend Express para CRUD Afiliados — correcciones y comentarios detallados.

// Cargar variables de entorno desde .env (dotenv)
require("dotenv").config();

// Importar dependencias
const express = require("express");
const cors = require("cors");

// Importar helper de conexión (archivo helpers.js corregido)
const { getpool } = require("./helpers");

// Crear la app Express y leer el puerto del entorno (trim para evitar espacios)
const app = express();
const PORT = process.env.PORT ? Number(String(process.env.PORT).trim()) : 3001;

// ---------- CORS ----------
// Configuración de CORS para permitir peticiones desde el frontend durante desarrollo.
// En producción restringe origin a tu dominio.
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  })
);

// Aceptar preflight para todas las rutas (usando regex compatible con Express 5)
app.options(/.*/, cors());

// ---------- Middleware para JSON ----------
app.use(express.json());

// ---------- Helpers de respuesta ----------
function ok(res, data) {
  return res.status(200).json({ ok: true, data });
}

function fail(res, message = "Error interno del servidor", status = 500) {
  return res.status(status).json({ ok: false, error: message });
}

// ---------- Rutas CRUD ----------

// GET todos los afiliados
app.get("/api/afiliados", async (req, res) => {
  try {
    const pool = await getpool();
    const [rows] = await pool.query("SELECT * FROM afiliados ORDER BY id DESC");
    return ok(res, rows);
  } catch (error) {
    console.error("❌ Error GET /api/afiliados:", error);
    return fail(res);
  }
});

// GET afiliado por id
app.get("/api/afiliados/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const pool = await getpool();
    const [rows] = await pool.query("SELECT * FROM afiliados WHERE id = ?", [
      id,
    ]);
    if (rows.length === 0) return fail(res, "Afiliado no encontrado", 404);
    return ok(res, rows[0]);
  } catch (error) {
    console.error(`❌ Error GET /api/afiliados/${req.params.id}:`, error);
    return fail(res);
  }
});

// POST crear afiliado
app.post("/api/afiliados", async (req, res) => {
  try {
    const { nombre, email, telefono } = req.body;
    if (!nombre || !email || !telefono)
      return fail(res, "Faltan datos obligatorios", 400);

    const pool = await getpool();
    const [result] = await pool.query(
      "INSERT INTO afiliados (nombre, email, telefono) VALUES (?, ?, ?)",
      [nombre, email, telefono || null]
    );

    const [rows] = await pool.query("SELECT * FROM afiliados WHERE id = ?", [
      result.insertId,
    ]);

    return ok(res, rows[0]);
  } catch (error) {
    console.error("❌ Error POST /api/afiliados:", error);
    return fail(res);
  }
});

// PUT actualizar afiliado
app.put("/api/afiliados/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, email, telefono } = req.body;
    if (!nombre || !email) return fail(res, "Faltan datos obligatorios", 400);

    const pool = await getpool();
    const [result] = await pool.query(
      "UPDATE afiliados SET nombre = ?, email = ?, telefono = ? WHERE id = ?",
      [nombre, email, telefono || null, id]
    );

    if (result.affectedRows === 0)
      return fail(res, "Afiliado no encontrado", 404);

    const [rows] = await pool.query("SELECT * FROM afiliados WHERE id = ?", [
      id,
    ]);
    return ok(res, rows[0]);
  } catch (error) {
    console.error(`❌ Error PUT /api/afiliados/${req.params.id}:`, error);
    return fail(res);
  }
});

// DELETE eliminar afiliado
app.delete("/api/afiliados/:id", async (req, res) => {
  console.log(`➡️ DELETE ${req.originalUrl} - headers:`, req.headers);
  try {
    const { id } = req.params;
    const pool = await getpool();

    const [result] = await pool.query("DELETE FROM afiliados WHERE id = ?", [
      id,
    ]);

    if (result.affectedRows === 0)
      return fail(res, "Afiliado no encontrado", 404);

    return res.status(200).json({
      ok: true,
      message: "Afiliado eliminado correctamente",
      id: Number(id),
    });
  } catch (error) {
    console.error("❌ Error DELETE /api/afiliados:", error);

    // Manejo de error de integridad referencial en MySQL (si aplica)
    if (error.code === "ER_ROW_IS_REFERENCED_2" || error.errno === 1451)
      return fail(res, "No se puede eliminar: registro referenciado", 400);

    return fail(res, "Error en el servidor", 500);
  }
});

// Ruta base (prueba)
app.get("/", (req, res) => {
  res.send(
    "✅ API CRUD funcionando. Rutas: GET/POST/PUT/DELETE /api/afiliados"
  );
});

// Start server: usamos el PORT parseado
app.listen(PORT, () => {
  console.log(`🌐 Servidor escuchando en http://localhost:${PORT}`);
});

/*

{
  "expo": {
    "name": "Expo CRUD Afiliados",
    "slug": "expo-crud-afiliados",
    "scheme": "expocrud",
    "version": "1.0.0",
    "platforms": ["ios", "android", "web"],
    "web": {
      "bundler": "metro"
    }
  }
}
  */
