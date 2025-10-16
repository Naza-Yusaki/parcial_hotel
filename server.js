// server.js - CRUD global inteligente (versión con detección automática de claves primarias)
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { getpool } = require("./helpers");

const app = express();
const PORT = process.env.PORT ? Number(String(process.env.PORT).trim()) : 3001;

app.use(cors({ origin: "*", methods: ["GET", "POST", "PUT", "DELETE"] }));
app.use(express.json());

// ------------------------------------------------------------
// 🧩 Funciones auxiliares
// ------------------------------------------------------------
function ok(res, data) {
  return res.status(200).json({ ok: true, data });
}

function fail(res, msg = "Error interno", status = 500) {
  return res.status(status).json({ ok: false, error: msg });
}

const IGNORE_FIELDS = [
  "id",
  "created_at",
  "updated_at",
  "create_en",
  "fecha_creacion",
  "fecha_registro",
  "creado_en",
];

// ------------------------------------------------------------
// 📋 Listar todas las tablas
// ------------------------------------------------------------
app.get("/api/tables", async (req, res) => {
  try {
    const pool = await getpool();
    const [rows] = await pool.query("SHOW TABLES");
    const tables = rows.map((r) => Object.values(r)[0]);
    return ok(res, tables);
  } catch (err) {
    console.error("❌ Error listando tablas:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// 🧱 Obtener estructura filtrada de una tabla (versión inteligente)
// ------------------------------------------------------------
app.get("/api/:table/structure", async (req, res) => {
  try {
    const pool = await getpool();
    const table = req.params.table;

    // Obtenemos descripción de columnas y clave primaria
    const [columns] = await pool.query(`DESCRIBE \`${table}\``);
    const [pkInfo] = await pool.query(
      `SHOW KEYS FROM \`${table}\` WHERE Key_name = 'PRIMARY'`
    );
    const primaryKey = pkInfo.length ? pkInfo[0].Column_name : "id";

    // Campos a ignorar
    const IGNORE_FIELDS = [
      primaryKey,
      "created_at",
      "updated_at",
      "creado_en",
      "create_en",
      "fecha_creacion",
      "fecha_registro",
    ];

    // Filtrar campos válidos
    const filtered = columns
      .filter((col) => !IGNORE_FIELDS.includes(col.Field.toLowerCase()))
      .map((col) => {
        let inputType = "text";
        const type = col.Type.toLowerCase();
        if (type.includes("date")) inputType = "date";
        else if (type.includes("int") || type.includes("decimal"))
          inputType = "number";
        else if (type.includes("text")) inputType = "textarea";
        else if (type.includes("json")) inputType = "json";
        else inputType = "text";
        return {
          Field: col.Field,
          Type: col.Type,
          inputType,
        };
      });

    return ok(res, filtered);
  } catch (err) {
    console.error("❌ Error describiendo tabla:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// 🔍 Obtener registros
// ------------------------------------------------------------
app.get("/api/:table", async (req, res) => {
  try {
    const pool = await getpool();
    const [rows] = await pool.query(`SELECT * FROM \`${req.params.table}\``);
    return ok(res, rows);
  } catch (err) {
    console.error("❌ Error al listar datos:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// ➕ Insertar registro
// ------------------------------------------------------------
app.post("/api/:table", async (req, res) => {
  try {
    const pool = await getpool();
    const data = req.body;

    const keys = Object.keys(data).filter(
      (k) =>
        !IGNORE_FIELDS.includes(k.toLowerCase()) &&
        !k.toLowerCase().startsWith("id")
    );

    if (keys.length === 0)
      return fail(res, "No hay datos válidos para insertar", 400);

    const values = keys.map((k) => data[k]);
    const sql = `INSERT INTO \`${req.params.table}\` (${keys.join(
      ","
    )}) VALUES (${keys.map(() => "?").join(",")})`;
    const [result] = await pool.query(sql, values);

    return ok(res, { id: result.insertId });
  } catch (err) {
    console.error("❌ Error INSERT:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// ✏️ Actualizar registro (usando clave primaria real)
// ------------------------------------------------------------
app.put("/api/:table/:id", async (req, res) => {
  try {
    const pool = await getpool();
    const table = req.params.table;
    const idParam = req.params.id;

    // Detectar la PK
    const [keys] = await pool.query(
      `SHOW KEYS FROM \`${table}\` WHERE Key_name = 'PRIMARY'`
    );
    const pk = keys.length > 0 ? keys[0].Column_name : "id";

    const data = req.body;
    const keysToUpdate = Object.keys(data).filter(
      (k) =>
        !IGNORE_FIELDS.includes(k.toLowerCase()) &&
        !k.toLowerCase().startsWith("id")
    );

    if (keysToUpdate.length === 0)
      return fail(res, "No hay campos válidos para actualizar", 400);

    const updates = keysToUpdate.map((k) => `\`${k}\`=?`).join(",");
    const sql = `UPDATE \`${table}\` SET ${updates} WHERE \`${pk}\`=?`;
    const values = [...keysToUpdate.map((k) => data[k]), idParam];

    const [result] = await pool.query(sql, values);
    return ok(res, result);
  } catch (err) {
    console.error("❌ Error UPDATE:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// 🗑️ Eliminar registro (usando clave primaria real)
// ------------------------------------------------------------
app.delete("/api/:table/:id", async (req, res) => {
  try {
    const pool = await getpool();
    const table = req.params.table;
    const idParam = req.params.id;

    // Detectar PK
    const [keys] = await pool.query(
      `SHOW KEYS FROM \`${table}\` WHERE Key_name = 'PRIMARY'`
    );
    const pk = keys.length > 0 ? keys[0].Column_name : "id";

    const sql = `DELETE FROM \`${table}\` WHERE \`${pk}\`=?`;
    const [result] = await pool.query(sql, [idParam]);

    return ok(res, result);
  } catch (err) {
    console.error("❌ Error DELETE:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// 🚀 Iniciar servidor
// ------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`✅ Servidor global iniciado en http://localhost:${PORT}`);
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
}// server.js - CRUD dinámico (multi-tabla)
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { getpool } = require("./helpers");

const app = express();
const PORT = process.env.PORT ? Number(String(process.env.PORT).trim()) : 3001;

app.use(cors({ origin: "*", methods: ["GET", "POST", "PUT", "DELETE"] }));
app.use(express.json());

// Helpers
function ok(res, data) {
  return res.status(200).json({ ok: true, data });
}
function fail(res, msg = "Error interno", status = 500) {
  return res.status(status).json({ ok: false, error: msg });
}

// 🔹 Listar tablas disponibles
app.get("/api/tables", async (req, res) => {
  try {
    const pool = await getpool();
    const [rows] = await pool.query("SHOW TABLES");
    const tables = rows.map((r) => Object.values(r)[0]);
    return ok(res, tables);
  } catch (err) {
    console.error("❌ Error listando tablas:", err);
    return fail(res);
  }
});

// 🔹 Obtener estructura (campos) de una tabla
app.get("/api/:table/structure", async (req, res) => {
  try {
    const pool = await getpool();
    const table = req.params.table;
    const [rows] = await pool.query(`DESCRIBE \`${table}\``);
    return ok(res, rows);
  } catch (err) {
    console.error("❌ Error describiendo tabla:", err);
    return fail(res);
  }
});

// 🔹 CRUD genérico dinámico
app.get("/api/:table", async (req, res) => {
  try {
    const pool = await getpool();
    const [rows] = await pool.query(`SELECT * FROM \`${req.params.table}\``);
    return ok(res, rows);
  } catch (err) {
    return fail(res);
  }
});

app.post("/api/:table", async (req, res) => {
  try {
    const pool = await getpool();
    const keys = Object.keys(req.body);
    const values = Object.values(req.body);
    const sql = `INSERT INTO \`${req.params.table}\` (${keys.join(
      ","
    )}) VALUES (${keys.map(() => "?").join(",")})`;
    const [result] = await pool.query(sql, values);
    return ok(res, { id: result.insertId });
  } catch (err) {
    console.error("❌ Error POST:", err);
    return fail(res);
  }
});

app.put("/api/:table/:id", async (req, res) => {
  try {
    const pool = await getpool();
    const updates = Object.keys(req.body)
      .map((k) => `\`${k}\`=?`)
      .join(",");
    const sql = `UPDATE \`${req.params.table}\` SET ${updates} WHERE id=?`;
    const [result] = await pool.query(sql, [
      ...Object.values(req.body),
      req.params.id,
    ]);
    return ok(res, result);
  } catch (err) {
    console.error("❌ Error PUT:", err);
    return fail(res);
  }
});

app.delete("/api/:table/:id", async (req, res) => {
  try {
    const pool = await getpool();
    const sql = `DELETE FROM \`${req.params.table}\` WHERE id=?`;
    const [result] = await pool.query(sql, [req.params.id]);
    return ok(res, result);
  } catch (err) {
    console.error("❌ Error DELETE:", err);
    return fail(res);
  }
});

app.listen(PORT, () => console.log(`✅ Servidor http://localhost:${PORT}`));
  */
