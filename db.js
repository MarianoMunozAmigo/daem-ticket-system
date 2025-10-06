// db.js
import mysql from "mysql2/promise";

// 🔹 Conexión a MySQL con promesas
const pool = mysql.createPool({
  host: "localhost",
  user: "daem",       // cámbialo si usas otro usuario
  password: "1234",       // pon tu clave si la tienes
  database: "daem_tickets",   // asegúrate que el nombre coincide con tu BD
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export default pool;
