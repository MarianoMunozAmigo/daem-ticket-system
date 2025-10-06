-- ======================================
-- Script de creación de base de datos DAEM
-- ======================================

-- Desactivar validación de claves foráneas temporalmente
SET FOREIGN_KEY_CHECKS = 0;

-- ========================
-- Eliminar tablas si existen
-- ========================
DROP TABLE IF EXISTS tickets;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS establecimientos;

-- ========================
-- Reactivar validación
-- ========================
SET FOREIGN_KEY_CHECKS = 1;

-- ========================
-- Crear tabla establecimientos
-- ========================
CREATE TABLE establecimientos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(150) NOT NULL
);

-- ========================
-- Crear tabla usuarios
-- ========================
CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  rut VARCHAR(12) NOT NULL UNIQUE,
  password VARCHAR(100) NOT NULL,
  rol ENUM('director','funcionario') NOT NULL,
  establecimiento_id INT NULL,
  FOREIGN KEY (establecimiento_id) REFERENCES establecimientos(id)
);

-- ========================
-- Crear tabla tickets
-- ========================
CREATE TABLE tickets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  director_id INT NOT NULL,
  establecimiento_id INT NOT NULL,
  nombre_funcionario VARCHAR(100) NOT NULL,
  rut_funcionario VARCHAR(12) NOT NULL,
  cargo VARCHAR(100) NOT NULL,
  funcion VARCHAR(200) NOT NULL,
  fecha_salida DATE NOT NULL,
  hora_salida TIME NOT NULL,
  estado ENUM('creado','ingresado') DEFAULT 'creado',
  FOREIGN KEY (director_id) REFERENCES usuarios(id),
  FOREIGN KEY (establecimiento_id) REFERENCES establecimientos(id)
);

-- ========================
-- Insertar datos iniciales
-- ========================

-- Establecimientos
INSERT INTO establecimientos (nombre) VALUES
('Escuela San José'),
('Colegio Talca Centro'),
('Instituto Nacional de Talca');

-- Usuarios
INSERT INTO usuarios (nombre, rut, password, rol, establecimiento_id) VALUES
('LOYOLA MONTECINOS PAULINA DEL PILAR', '13575336-K', '5336', 'director', 1),
('Funcionario Puerta DAEM', '11111111-1', '1234', 'funcionario', NULL);
