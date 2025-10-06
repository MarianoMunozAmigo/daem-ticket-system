// create_director.js (ajustado SIN establecimiento_id)
import mysql from "mysql2";
import bcrypt from "bcrypt";
import dotenv from "dotenv";

dotenv.config();

console.log("🔑 DB_USER:", process.env.DB_USER);
console.log("🔑 DB_PASSWORD:", process.env.DB_PASSWORD ? "********" : "(vacío)");

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT
}).promise();

async function crearDirector() {
  try {
    const rut = "17187286-3";  
    const nombre = "Director Demo";
    const passwordPlano = "clave123"; 

    const passwordHash = await bcrypt.hash(passwordPlano, 10);

    const [result] = await pool.query(
      "INSERT INTO directores (rut, nombre, password) VALUES (?, ?, ?)",
      [rut, nombre, passwordHash]
    );

    console.log("✅ Director creado con ID:", result.insertId);
  } catch (err) {
    console.error("❌ Error creando director:", err);
  } finally {
    pool.end();
  }
}

crearDirector();
