import mysql from "mysql2/promise";
import fs from "fs";
import csv from "csv-parser";
import dotenv from "dotenv";

dotenv.config();

console.log("Variables .env:", {
  DB_HOST: process.env.DB_HOST,
  DB_USER: process.env.DB_USER,
  DB_PASS: process.env.DB_PASS,
  DB_NAME: process.env.DB_NAME,
});

async function seed() {
  try {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      database: process.env.DB_NAME,
    });

    console.log("✅ Conectado a la base de datos");

    // Limpiar tablas antes de insertar
    await connection.query("SET FOREIGN_KEY_CHECKS=0");
    await connection.query("TRUNCATE TABLE tickets");
    await connection.query("TRUNCATE TABLE directores");
    await connection.query("TRUNCATE TABLE establecimientos");
    await connection.query("SET FOREIGN_KEY_CHECKS=1");

    const directores = [];

    // 🔹 Forzamos nombres de columnas correctos
    fs.createReadStream("directores.csv")
      .pipe(
        csv({
          separator: ";",
          mapHeaders: ({ header }) => header.trim().toLowerCase(),
        })
      )
      .on("data", (row) => {
        const nombre = row["nombre"]?.trim();
        const establecimiento = row["establecimiento"]?.trim();
        const rut = row["rut"]?.trim();
        const password = row["password"]?.trim();

        if (nombre && establecimiento && rut && password) {
          directores.push({ nombre, establecimiento, rut, password });
        } else {
          console.log("⚠️ Fila inválida:", row);
        }
      })
      .on("end", async () => {
        console.log(`📥 Total filas válidas: ${directores.length}`);

        for (const dir of directores) {
          try {
            // Insertar establecimiento (si no existe)
            const [est] = await connection.query(
              "INSERT INTO establecimientos (nombre) VALUES (?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)",
              [dir.establecimiento]
            );

            const establecimientoId = est.insertId;

            // Insertar director
            await connection.query(
              "INSERT INTO directores (nombre, rut, password, establecimiento_id) VALUES (?, ?, ?, ?)",
              [dir.nombre, dir.rut, dir.password, establecimientoId]
            );
          } catch (err) {
            console.error("❌ Error insertando fila:", dir, err.message);
          }
        }

        console.log("🎉 Importación completada.");
        await connection.end();
      });
  } catch (error) {
    console.error("❌ Error en seed:", error);
  }
}

seed();
