import fs from "fs";
import csv from "csv-parser";
import mysql from "mysql2/promise";

const connection = await mysql.createConnection({
  host: "localhost",
  user: "daem", // o el usuario real
  password: "1234", // contraseña si aplica
  database: "daem_tickets",
});

console.log("📂 Conectado a MySQL. Leyendo directores.csv...");

const resultados = [];

fs.createReadStream("directores.csv")
  .pipe(csv({ separator: ";" }))
  .on("data", (data) => resultados.push(data))
  .on("end", async () => {
    console.log(`📋 ${resultados.length} registros encontrados en el CSV.`);

    for (const fila of resultados) {
      // Normalizar nombres de columnas por si vienen con mayúsculas o espacios
      const keys = Object.keys(fila);
      const obj = {};
      for (const k of keys) {
        obj[k.toLowerCase().trim()] = fila[k]?.trim();
      }

      const nombre = obj["nombre"];
      const establecimiento = obj["establecimiento"];
      const rut = obj["rut"];
      const password = obj["password"];

      if (!nombre || !establecimiento || !rut || !password) {
        console.warn("⚠️ Registro inválido:", obj);
        continue;
      }

      try {
        // Buscar el ID del establecimiento
        const [rows] = await connection.execute(
          "SELECT id FROM establecimientos WHERE nombre = ?",
          [establecimiento]
        );

        if (rows.length === 0) {
          console.warn(`⚠️ Establecimiento no encontrado: ${establecimiento}`);
          continue;
        }

        const establecimiento_id = rows[0].id;

        // Evitar duplicados
        const [existe] = await connection.execute(
          "SELECT id FROM usuarios WHERE rut = ?",
          [rut]
        );
        if (existe.length > 0) {
          console.log(`↩️ Ya existe: ${nombre} (${rut})`);
          continue;
        }

        // Insertar el director
        await connection.execute(
          "INSERT INTO usuarios (nombre, rut, password, rol, establecimiento_id) VALUES (?, ?, ?, 'director', ?)",
          [nombre, rut, password, establecimiento_id]
        );

        console.log(`✅ Insertado: ${nombre}`);
      } catch (error) {
        console.error("❌ Error al insertar:", obj, error.message);
      }
    }

    console.log("🎉 Importación finalizada.");
    await connection.end();
  });
