-- phpMyAdmin SQL Dump
-- version 5.2.2
-- https://www.phpmyadmin.net/
--
-- Servidor: localhost:3306
-- Tiempo de generación: 19-10-2025 a las 00:10:59
-- Versión del servidor: 8.0.30
-- Versión de PHP: 8.1.10

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `hotel`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `habitaciones`
--

CREATE TABLE `habitaciones` (
  `id` int NOT NULL,
  `numero` varchar(10) NOT NULL,
  `tipo` varchar(30) NOT NULL,
  `capacidad` int NOT NULL,
  `precio_noche` decimal(10,2) NOT NULL,
  `estado` varchar(15) NOT NULL,
  `piso` int DEFAULT NULL,
  `descripcion` varchar(150) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Volcado de datos para la tabla `habitaciones`
--

INSERT INTO `habitaciones` (`id`, `numero`, `tipo`, `capacidad`, `precio_noche`, `estado`, `piso`, `descripcion`) VALUES
(1, '101', 'Individual', 1, 75.00, 'Ocupada', 1, 'Habitación individual con cama sencilla'),
(2, '102', 'Doble', 2, 120.00, 'Disponible', 1, 'Habitación doble con dos camas'),
(3, '201', 'Suite', 4, 250.00, 'Mantenimiento', 2, 'Suite ejecutiva con sala y dormitorio'),
(4, '202', 'Triple', 3, 180.00, 'Mantenimiento', 2, 'Habitación triple para familias'),
(5, '301', 'Individual', 1, 80.00, 'Disponible', 3, 'Habitación individual con vista al mar'),
(6, '401', 'doble', 2, 300.00, 'disponible', 3, 'mabitacion pareja'),
(7, '111', 'suite', 6, 990.00, 'disponible', 2, 'joya');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `reservas`
--

CREATE TABLE `reservas` (
  `id` int NOT NULL,
  `habitacion_id` int NOT NULL,
  `huesped_nombre` varchar(120) NOT NULL,
  `huesped_doc` varchar(20) NOT NULL,
  `check_in` date NOT NULL,
  `check_out` date NOT NULL,
  `estado` varchar(20) NOT NULL,
  `total` decimal(12,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Volcado de datos para la tabla `reservas`
--

INSERT INTO `reservas` (`id`, `habitacion_id`, `huesped_nombre`, `huesped_doc`, `check_in`, `check_out`, `estado`, `total`) VALUES
(1, 3, 'Juan Pérez', '12345678A', '2024-01-15', '2024-02-29', 'Completada', 1250.00),
(2, 4, 'María García', '87654321B', '2024-01-10', '2024-01-12', 'Completada', 360.00),
(3, 1, 'Carlos López', '11223344C', '2024-01-18', '2024-01-22', 'Activa', 300.00),
(4, 1, 'marco', '123456789098', '2025-10-19', '2025-10-29', 'Activa', 750.00);

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `habitaciones`
--
ALTER TABLE `habitaciones`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_habitaciones_numero` (`numero`),
  ADD KEY `idx_habitaciones_estado` (`estado`);

--
-- Indices de la tabla `reservas`
--
ALTER TABLE `reservas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `habitacion_id` (`habitacion_id`),
  ADD KEY `idx_reservas_check_in` (`check_in`),
  ADD KEY `idx_reservas_check_out` (`check_out`),
  ADD KEY `idx_reservas_estado` (`estado`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `habitaciones`
--
ALTER TABLE `habitaciones`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT de la tabla `reservas`
--
ALTER TABLE `reservas`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `reservas`
--
ALTER TABLE `reservas`
  ADD CONSTRAINT `reservas_ibfk_1` FOREIGN KEY (`habitacion_id`) REFERENCES `habitaciones` (`id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
