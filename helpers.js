// helpers.js
// Helper que crea y devuelve un pool de conexiones a MySQL usando mysql2/promise
// Comentarios línea por línea explicando cada sección.

const mysql = require("mysql2/promise"); // driver MySQL con promesas

let pool; // variable singleton para el pool

// Función que devuelve (o crea) el pool de conexiones
async function getpool() {
  // Si ya existe el pool, lo retornamos (evita crear múltiples pools)
  if (pool) return pool;

  // Leemos variables de entorno (coherentes con .env propuesto arriba)
  const host = process.env.DB_HOST || "localhost";
  const user = process.env.DB_USER || "root";
  // Usamos DB_PASS (coincide con el .env corregido)
  const password = process.env.DB_PASS || "";
  const database = process.env.DB_NAME || "read_demo";
  const port = process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306; // puerto MySQL por defecto 3306

  // Creamos el pool con opciones correctas (nombres de keys según mysql2)
  pool = mysql.createPool({
    host,
    user,
    password,
    database,
    port,
    waitForConnections: true, // esperar por conexiones si no hay disponibles
    connectionLimit: 10, // máximo de conexiones en el pool
    queueLimit: 0, // sin límite de cola
  });

  console.log(
    `✅ MySQL pool creado - host=${host} db=${database} port=${port} user=${user}`
  );

  return pool;
}

// Exportamos como objeto para mantener compatibilidad con require destructuring
module.exports = { getpool };
