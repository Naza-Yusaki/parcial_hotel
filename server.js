// server.js - CRUD global inteligente con lógica de reservas/habitaciones
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");

const app = express();
const PORT = process.env.PORT ? Number(String(process.env.PORT).trim()) : 3001;

app.use(cors({ origin: "*", methods: ["GET", "POST", "PUT", "DELETE"] }));
app.use(express.json());

// ------------------------------------------------------------
// 🗄️ Configuración de Base de Datos
// ------------------------------------------------------------
const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "hotel",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
};

const pool = mysql.createPool(dbConfig);

// Función para obtener el pool de conexiones
async function getPool() {
  try {
    const connection = await pool.getConnection();
    console.log("✅ Conexión a la base de datos establecida");
    connection.release();
    return pool;
  } catch (error) {
    console.error("❌ Error conectando a la base de datos:", error.message);
    throw error;
  }
}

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

// Función para verificar disponibilidad de habitación
async function verificarDisponibilidadHabitacion(
  habitacion_id,
  check_in,
  check_out
) {
  try {
    const pool = await getPool();

    const [reservasSolapadas] = await pool.query(
      `SELECT id FROM reservas 
       WHERE habitacion_id = ? 
       AND estado IN ('Activa', 'Pendiente')
       AND (
         (check_in BETWEEN ? AND ?) 
         OR (check_out BETWEEN ? AND ?)
         OR (? BETWEEN check_in AND check_out)
         OR (? BETWEEN check_in AND check_out)
       )`,
      [
        habitacion_id,
        check_in,
        check_out,
        check_in,
        check_out,
        check_in,
        check_out,
      ]
    );

    return reservasSolapadas.length === 0;
  } catch (error) {
    console.error("Error verificando disponibilidad:", error);
    return false;
  }
}

// Función para calcular total de reserva
function calcularTotalReserva(check_in, check_out, precio_noche) {
  const fechaInicio = new Date(check_in);
  const fechaFin = new Date(check_out);
  const diferenciaMs = fechaFin - fechaInicio;
  const noches = Math.ceil(diferenciaMs / (1000 * 60 * 60 * 24));
  return noches > 0 ? noches * precio_noche : precio_noche;
}

// Función para actualizar estado de habitación
async function actualizarEstadoHabitacion(habitacion_id, nuevo_estado) {
  try {
    const pool = await getPool();
    await pool.query("UPDATE habitaciones SET estado = ? WHERE id = ?", [
      nuevo_estado,
      habitacion_id,
    ]);
    return true;
  } catch (error) {
    console.error("Error actualizando estado de habitación:", error);
    return false;
  }
}

// ------------------------------------------------------------
// 📋 Listar todas las tablas
// ------------------------------------------------------------
app.get("/api/tables", async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query("SHOW TABLES");
    const tables = rows.map((r) => Object.values(r)[0]);
    return ok(res, tables);
  } catch (err) {
    console.error("❌ Error listando tablas:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// 🧱 Obtener estructura de tabla
// ------------------------------------------------------------
app.get("/api/:table/structure", async (req, res) => {
  try {
    const pool = await getPool();
    const table = req.params.table;

    const [columns] = await pool.query(`DESCRIBE \`${table}\``);
    const [pkInfo] = await pool.query(
      `SHOW KEYS FROM \`${table}\` WHERE Key_name = 'PRIMARY'`
    );
    const primaryKey = pkInfo.length ? pkInfo[0].Column_name : "id";

    const filtered = columns
      .filter((col) => !IGNORE_FIELDS.includes(col.Field.toLowerCase()))
      .map((col) => {
        let inputType = "text";
        const type = col.Type.toLowerCase();
        if (type.includes("date")) inputType = "date";
        else if (type.includes("int") || type.includes("decimal"))
          inputType = "number";
        else if (type.includes("text")) inputType = "textarea";
        else inputType = "text";
        return { Field: col.Field, Type: col.Type, inputType };
      });

    return ok(res, filtered);
  } catch (err) {
    console.error("❌ Error describiendo tabla:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// 🔍 Obtener registros de una tabla
// ------------------------------------------------------------
app.get("/api/:table", async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query(`SELECT * FROM \`${req.params.table}\``);
    return ok(res, rows);
  } catch (err) {
    console.error("❌ Error al listar datos:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// 🏨 Obtener habitaciones disponibles con filtros
// ------------------------------------------------------------
app.get("/api/habitaciones/disponibles", async (req, res) => {
  try {
    const { fecha_inicio, fecha_fin, capacidad, tipo } = req.query;
    const pool = await getPool();

    let query = `
      SELECT h.id, h.numero, h.tipo, h.capacidad, h.precio_noche, h.piso, h.descripcion 
      FROM habitaciones h 
      WHERE h.estado = 'Disponible'
    `;
    const params = [];

    // Filtros opcionales
    if (capacidad) {
      query += " AND h.capacidad >= ?";
      params.push(capacidad);
    }

    if (tipo) {
      query += " AND h.tipo = ?";
      params.push(tipo);
    }

    // Verificar disponibilidad por fechas si se proporcionan
    if (fecha_inicio && fecha_fin) {
      query += ` AND h.id NOT IN (
        SELECT habitacion_id FROM reservas 
        WHERE estado IN ('Activa', 'Pendiente')
        AND (
          (check_in BETWEEN ? AND ?) 
          OR (check_out BETWEEN ? AND ?)
          OR (? BETWEEN check_in AND check_out)
        )
      )`;
      params.push(
        fecha_inicio,
        fecha_fin,
        fecha_inicio,
        fecha_fin,
        fecha_inicio
      );
    }

    const [rows] = await pool.query(query, params);
    return ok(res, rows);
  } catch (err) {
    console.error("❌ Error al listar habitaciones disponibles:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// 📊 Obtener reservas con información de habitación
// ------------------------------------------------------------
app.get("/api/reservas/detalles", async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query(`
      SELECT 
        r.*,
        h.numero as habitacion_numero,
        h.tipo as habitacion_tipo,
        h.piso as habitacion_piso
      FROM reservas r
      LEFT JOIN habitaciones h ON r.habitacion_id = h.id
      ORDER BY r.check_in DESC
    `);
    return ok(res, rows);
  } catch (err) {
    console.error("❌ Error al obtener reservas:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// ➕ Insertar registro (con lógica especial para reservas)
// ------------------------------------------------------------
app.post("/api/:table", async (req, res) => {
  try {
    const pool = await getPool();
    const table = req.params.table;
    const data = req.body;

    // 🔹 Lógica especial: crear reserva
    if (table === "reservas") {
      const {
        habitacion_id,
        huesped_nombre,
        huesped_doc,
        check_in,
        check_out,
        estado = "Pendiente",
      } = data;

      // Validar campos mínimos
      if (!habitacion_id || !check_in || !check_out || !huesped_nombre)
        return fail(
          res,
          "Faltan campos obligatorios: habitacion_id, check_in, check_out, huesped_nombre",
          400
        );

      // Verificar que la habitación existe y está disponible
      const [habitacion] = await pool.query(
        "SELECT precio_noche, estado FROM habitaciones WHERE id = ?",
        [habitacion_id]
      );

      if (!habitacion.length) return fail(res, "Habitación no encontrada", 404);

      if (habitacion[0].estado !== "Disponible")
        return fail(res, "La habitación no está disponible", 400);

      // Verificar que no hay reservas solapadas
      const disponible = await verificarDisponibilidadHabitacion(
        habitacion_id,
        check_in,
        check_out
      );
      if (!disponible)
        return fail(res, "La habitación ya está reservada en esas fechas", 400);

      // Calcular total
      const total = calcularTotalReserva(
        check_in,
        check_out,
        habitacion[0].precio_noche
      );

      // Insertar reserva
      const sql = `
        INSERT INTO reservas (habitacion_id, huesped_nombre, huesped_doc, check_in, check_out, estado, total)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `;
      const [result] = await pool.query(sql, [
        habitacion_id,
        huesped_nombre,
        huesped_doc || "",
        check_in,
        check_out,
        estado,
        total,
      ]);

      // Actualizar estado de la habitación solo si la reserva está Activa
      if (estado === "Activa") {
        await actualizarEstadoHabitacion(habitacion_id, "Ocupada");
      }

      return ok(res, {
        id: result.insertId,
        total,
        mensaje: "Reserva creada exitosamente",
      });
    }

    // 🔹 Lógica genérica para otras tablas
    const keys = Object.keys(data).filter(
      (k) =>
        !IGNORE_FIELDS.includes(k.toLowerCase()) &&
        !k.toLowerCase().startsWith("id")
    );
    if (keys.length === 0)
      return fail(res, "No hay datos válidos para insertar", 400);

    const values = keys.map((k) => data[k]);
    const sql = `INSERT INTO \`${table}\` (${keys.join(",")}) VALUES (${keys
      .map(() => "?")
      .join(",")})`;
    const [result] = await pool.query(sql, values);

    return ok(res, { id: result.insertId });
  } catch (err) {
    console.error("❌ Error INSERT:", err);
    return fail(res, err.message);
  }
});

// ------------------------------------------------------------
// ✅ Check-in de reserva
// ------------------------------------------------------------
app.put("/api/reservas/:id/checkin", async (req, res) => {
  try {
    const pool = await getPool();
    const reservaId = req.params.id;

    // Verificar que la reserva existe
    const [reserva] = await pool.query("SELECT * FROM reservas WHERE id = ?", [
      reservaId,
    ]);

    if (!reserva.length) return fail(res, "Reserva no encontrada", 404);

    // Actualizar estado de reserva y habitación
    await pool.query("UPDATE reservas SET estado = 'Activa' WHERE id = ?", [
      reservaId,
    ]);

    await pool.query(
      "UPDATE habitaciones SET estado = 'Ocupada' WHERE id = ?",
      [reserva[0].habitacion_id]
    );

    return ok(res, { mensaje: "Check-in realizado exitosamente" });
  } catch (err) {
    console.error("❌ Error en check-in:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// ✅ Check-out de reserva
// ------------------------------------------------------------
app.put("/api/reservas/:id/checkout", async (req, res) => {
  try {
    const pool = await getPool();
    const reservaId = req.params.id;

    // Verificar que la reserva existe
    const [reserva] = await pool.query("SELECT * FROM reservas WHERE id = ?", [
      reservaId,
    ]);

    if (!reserva.length) return fail(res, "Reserva no encontrada", 404);

    // Actualizar estado de reserva y habitación
    await pool.query("UPDATE reservas SET estado = 'Completada' WHERE id = ?", [
      reservaId,
    ]);

    await pool.query(
      "UPDATE habitaciones SET estado = 'Mantenimiento' WHERE id = ?",
      [reserva[0].habitacion_id]
    );

    return ok(res, {
      mensaje: "Check-out realizado exitosamente",
      habitacion_id: reserva[0].habitacion_id,
    });
  } catch (err) {
    console.error("❌ Error en check-out:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// 🏠 Liberar habitación (después de mantenimiento)
// ------------------------------------------------------------
app.put("/api/habitaciones/:id/liberar", async (req, res) => {
  try {
    const pool = await getPool();
    const habitacionId = req.params.id;

    await pool.query(
      "UPDATE habitaciones SET estado = 'Disponible' WHERE id = ?",
      [habitacionId]
    );

    return ok(res, { mensaje: "Habitación liberada y disponible" });
  } catch (err) {
    console.error("❌ Error liberando habitación:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// ✏️ Actualizar registro
// ------------------------------------------------------------
app.put("/api/:table/:id", async (req, res) => {
  try {
    const pool = await getPool();
    const table = req.params.table;
    const idParam = req.params.id;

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
// 🗑️ Eliminar registro (libera habitación si era una reserva)
// ------------------------------------------------------------
app.delete("/api/:table/:id", async (req, res) => {
  try {
    const pool = await getPool();
    const table = req.params.table;
    const idParam = req.params.id;

    // Si se elimina una reserva, liberar la habitación
    if (table === "reservas") {
      const [reserva] = await pool.query(
        "SELECT habitacion_id FROM reservas WHERE id = ?",
        [idParam]
      );

      if (reserva.length) {
        const habitacion_id = reserva[0].habitacion_id;
        await pool.query(
          "UPDATE habitaciones SET estado = 'Disponible' WHERE id = ?",
          [habitacion_id]
        );
      }
    }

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
// 📈 Métricas y reportes
// ------------------------------------------------------------
app.get("/api/reportes/ocupacion", async (req, res) => {
  try {
    const pool = await getPool();

    const [ocupacion] = await pool.query(`
      SELECT 
        COUNT(*) as total_habitaciones,
        SUM(CASE WHEN estado = 'Ocupada' THEN 1 ELSE 0 END) as ocupadas,
        SUM(CASE WHEN estado = 'Disponible' THEN 1 ELSE 0 END) as disponibles,
        SUM(CASE WHEN estado = 'Mantenimiento' THEN 1 ELSE 0 END) as mantenimiento,
        ROUND((SUM(CASE WHEN estado = 'Ocupada' THEN 1 ELSE 0 END) / COUNT(*)) * 100, 2) as porcentaje_ocupacion
      FROM habitaciones
    `);

    const [ingresos] = await pool.query(`
      SELECT 
        SUM(total) as ingresos_totales,
        AVG(total) as promedio_por_reserva,
        COUNT(*) as total_reservas
      FROM reservas 
      WHERE estado = 'Completada'
    `);

    return ok(res, {
      ocupacion: ocupacion[0],
      ingresos: ingresos[0],
    });
  } catch (err) {
    console.error("❌ Error en reportes:", err);
    return fail(res);
  }
});

// ------------------------------------------------------------
// 🚀 Iniciar servidor
// ------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`✅ Servidor global iniciado en http://localhost:${PORT}`);
  console.log(`🏨 Sistema de Gestión Hotelera activo`);
});
