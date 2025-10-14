//db.js

const mysql = require("mysql2/promise");

const { DB_HOST, DB_USER, DB_PASS, DB_NAME, DB_PORT } = process.env;

let pool;
async function getpool() {
  if (!pool) {
    pool = mysql.createPool({
      host: DB_HOST,
      user: DB_USER,
      password: DB_PASS,
      database: DB_NAME,
      port: DB_PORT ? Number(DB_PORT) : 3306,
      waitforconnection: true,
      connectionlimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
}

module.exports = getpool;
