-- Catálogos de referencia (provincias, localidades, planes, etc.) copiados del
-- ambiente de testing el 2026-12-15 — son datos públicos/de configuración, no
-- datos de personas. No incluye prestadores, prospectos, clientes ni pólizas.
-- planes, listas_precios y promociones: de Cober (cober360_testing, 2026-12-15).


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

LOCK TABLES `provincias` WRITE;
/*!40000 ALTER TABLE `provincias` DISABLE KEYS */;
INSERT INTO `provincias` (`id`, `nombre`, `codigo`) VALUES (1,'Buenos Aires',NULL),
(2,'Catamarca',NULL),
(3,'Chaco',NULL),
(4,'Chubut',NULL),
(5,'Córdoba',NULL),
(6,'Corrientes',NULL),
(7,'Entre Ríos',NULL),
(8,'Formosa',NULL),
(9,'Jujuy',NULL),
(10,'La Pampa',NULL),
(11,'La Rioja',NULL),
(12,'Mendoza',NULL),
(13,'Misiones',NULL),
(14,'Neuquén',NULL),
(15,'Río Negro',NULL),
(16,'Salta',NULL),
(17,'San Juan',NULL),
(18,'San Luis',NULL),
(19,'Santa Cruz',NULL),
(20,'Santa Fe',NULL),
(21,'Santiago del Estero',NULL),
(22,'Tierra del Fuego',NULL),
(23,'Tucumán',NULL);
/*!40000 ALTER TABLE `provincias` ENABLE KEYS */;
UNLOCK TABLES;

LOCK TABLES `localidades` WRITE;
/*!40000 ALTER TABLE `localidades` DISABLE KEYS */;
INSERT INTO `localidades` (`id`, `nombre`, `provincia_id`, `codigo_postal`, `activo`) VALUES (44,'C.A.B.A',1,NULL,1),
(45,'Almirante Brown',1,NULL,1),
(46,'Avellaneda',1,NULL,1),
(47,'Berazategui',1,NULL,1),
(48,'Campana',1,NULL,1),
(49,'Esteban Echeverría',1,NULL,1),
(50,'Ezeiza',1,NULL,1),
(51,'Florencio Varela',1,NULL,1),
(52,'Gral. San Martín',1,NULL,1),
(53,'Hurlingham',1,NULL,1),
(54,'Ituzaingó',1,NULL,1),
(55,'José C. Paz',1,NULL,1),
(56,'La Matanza',1,NULL,1),
(57,'Lanús',1,NULL,1),
(58,'Lomas de Zamora',1,NULL,1),
(59,'Malvinas Argentinas',1,NULL,1),
(60,'Merlo',1,NULL,1),
(61,'Moreno',1,NULL,1),
(62,'Morón',1,NULL,1),
(63,'Pilar',1,NULL,1),
(64,'Quilmes',1,NULL,1),
(65,'San Fernando',1,NULL,1),
(66,'San Isidro',1,NULL,1),
(67,'San Miguel',1,NULL,1),
(68,'Tigre',1,NULL,1),
(69,'Tres de Febrero',1,NULL,1),
(70,'Vicente López',1,NULL,1),
(71,'Zárate',1,NULL,1);
/*!40000 ALTER TABLE `localidades` ENABLE KEYS */;
UNLOCK TABLES;

LOCK TABLES `tipos_afiliacion` WRITE;
/*!40000 ALTER TABLE `tipos_afiliacion` DISABLE KEYS */;
INSERT INTO `tipos_afiliacion` (`id`, `nombre`, `etiqueta`, `requiere_sueldo`, `requiere_categoria`, `categorias`, `rango_sueldo_min`, `rango_sueldo_max`) VALUES (1,'Particular/autonomo','Particular/autónomo',0,0,NULL,NULL,NULL),
(2,'Con recibo de sueldo','Con recibo de sueldo',1,0,NULL,NULL,NULL),
(3,'Monotributista','Monotributista',0,1,'[\"A\",\"B\",\"C\",\"D\",\"E\",\"F\",\"G\",\"H\",\"I\",\"J\",\"K\",\"A exento\",\"B exento\"]',NULL,NULL);
/*!40000 ALTER TABLE `tipos_afiliacion` ENABLE KEYS */;
UNLOCK TABLES;

LOCK TABLES `planes` WRITE;
/*!40000 ALTER TABLE `planes` DISABLE KEYS */;
INSERT INTO `planes` (`id`, `nombre`, `descripcion`) VALUES (1,'BM200',NULL),
(2,'BM400',NULL),
(3,'BM500',NULL);
/*!40000 ALTER TABLE `planes` ENABLE KEYS */;
UNLOCK TABLES;

LOCK TABLES `categorias_config` WRITE;
/*!40000 ALTER TABLE `categorias_config` DISABLE KEYS */;
INSERT INTO `categorias_config` (`id`, `nombre`, `descripcion`, `capacidad_maxima`, `prioridad`, `activa`, `created_at`, `updated_at`) VALUES (1,'Junior','Vendedores con poca experiencia',35,3,1,'2025-08-12 17:45:40','2025-11-07 11:58:37'),
(2,'Senior','Vendedores con experiencia media',45,2,1,'2025-08-12 17:45:40','2025-11-07 11:58:37'),
(3,'Expert','Vendedores expertos con alta capacidad',55,1,1,'2025-08-12 17:45:40','2025-11-07 11:58:37');
/*!40000 ALTER TABLE `categorias_config` ENABLE KEYS */;
UNLOCK TABLES;

LOCK TABLES `categorias_edad` WRITE;
/*!40000 ALTER TABLE `categorias_edad` DISABLE KEYS */;
INSERT INTO `categorias_edad` (`id`, `nombre`, `edad_min`, `edad_max`) VALUES (1,'0 a 20',0,20),
(2,'21 a 30',21,30),
(3,'31 a 40',31,40),
(4,'41 a 50',41,50),
(5,'51 a 60',51,60),
(6,'61 a 65',61,65);
/*!40000 ALTER TABLE `categorias_edad` ENABLE KEYS */;
UNLOCK TABLES;

LOCK TABLES `categorias_monotributo` WRITE;
/*!40000 ALTER TABLE `categorias_monotributo` DISABLE KEYS */;
INSERT INTO `categorias_monotributo` (`id`, `letra`, `aporte_presuntivo`) VALUES (1,'A',23125.10),
(2,'B',23125.10),
(3,'C',23125.10),
(4,'D',27482.00),
(5,'E',33514.63),
(6,'F',38541.83),
(7,'G',41558.15),
(8,'H',49936.80),
(9,'I',61666.93),
(10,'J',69207.71),
(11,'K',79094.54);
/*!40000 ALTER TABLE `categorias_monotributo` ENABLE KEYS */;
UNLOCK TABLES;

LOCK TABLES `nacionalidades` WRITE;
/*!40000 ALTER TABLE `nacionalidades` DISABLE KEYS */;
INSERT INTO `nacionalidades` (`id`, `nombre`) VALUES (1,'Afgana'),
(2,'Albanesa'),
(3,'Alemana'),
(4,'Andorrana'),
(5,'Angoleña'),
(6,'Antiguana'),
(8,'Argelina'),
(9,'Argentina'),
(10,'Armenia'),
(11,'Australiana'),
(12,'Austriaca'),
(13,'Azerbaiyana'),
(14,'Bahameña'),
(15,'Bahrainí'),
(16,'Bangladesí'),
(17,'Barbadense'),
(18,'Belga'),
(19,'Beliceña'),
(20,'Beninesa'),
(21,'Bielorrusa'),
(22,'Birmana'),
(23,'Boliviana'),
(24,'Bosnia'),
(25,'Botsuana'),
(26,'Brasileña'),
(27,'Británica'),
(28,'Bruneana'),
(29,'Búlgara'),
(30,'Burkinesa'),
(31,'Burundesa'),
(32,'Butanesa'),
(33,'Cabo Verdiana'),
(34,'Camboyana'),
(35,'Camerunesa'),
(36,'Canadiense'),
(37,'Catarí'),
(38,'Centroafricana'),
(39,'Chadiana'),
(40,'Checa'),
(41,'Chilena'),
(42,'China'),
(43,'Chipriota'),
(44,'Colombiana'),
(45,'Comorense'),
(46,'Congoleña'),
(49,'Costarricense'),
(50,'Croata'),
(51,'Cubana'),
(52,'Danesa'),
(53,'Dominica'),
(54,'Dominicana'),
(55,'Ecuatoriana'),
(56,'Egipcia'),
(58,'Emiratí'),
(59,'Eritrea'),
(60,'Eslovaca'),
(61,'Eslovena'),
(62,'Española'),
(63,'Estadounidense'),
(64,'Estonia'),
(65,'Etíope'),
(66,'Filipina'),
(67,'Finlandesa'),
(68,'Fiyiana'),
(69,'Francesa'),
(70,'Gabonesa'),
(71,'Gambiana'),
(72,'Georgiana'),
(73,'Ghanesa'),
(74,'Granadina'),
(75,'Griega'),
(76,'Guatemalteca'),
(77,'Guineana'),
(78,'Guineana Ecuatorial'),
(79,'Guineana-Bisau'),
(80,'Guyanesa'),
(81,'Haitiana'),
(82,'Hondureña'),
(83,'Húngara'),
(84,'India'),
(85,'Indonesia'),
(87,'Iraní'),
(86,'Iraquí'),
(88,'Irlandesa'),
(89,'Islandesa'),
(90,'Israelí'),
(91,'Italiana'),
(92,'Jamaicana'),
(93,'Japonesa'),
(94,'Jordana'),
(95,'Kazaja'),
(96,'Keniata'),
(97,'Kirguís'),
(98,'Kiribatiana'),
(99,'Kuwaití'),
(100,'Laosiana'),
(101,'Lesotense'),
(102,'Letona'),
(103,'Libanesa'),
(104,'Liberiana'),
(105,'Libia'),
(106,'Liechtensteiniana'),
(107,'Lituana'),
(108,'Luxemburguesa'),
(109,'Macedonia'),
(110,'Malasia'),
(111,'Malauí'),
(112,'Maldiva'),
(113,'Maliense'),
(114,'Maltesa'),
(115,'Marfileña'),
(116,'Marroquí'),
(117,'Marshallina'),
(118,'Mauriciana'),
(119,'Mauritana'),
(120,'Mexicana'),
(121,'Micronesia'),
(122,'Moldava'),
(123,'Monegasca'),
(124,'Mongola'),
(125,'Montenegrina'),
(126,'Mozambiqueña'),
(127,'Namibia'),
(128,'Nauruana'),
(136,'Neerlandesa'),
(134,'Neozelandesa'),
(129,'Nepalí'),
(130,'Nicaragüense'),
(131,'Nigeriana'),
(132,'Nigerina'),
(47,'Norcoreana'),
(133,'Noruega'),
(135,'Omana'),
(138,'Palaosiana'),
(139,'Palestina'),
(140,'Panameña'),
(141,'Papú'),
(137,'Paquistaní'),
(142,'Paraguaya'),
(143,'Peruana'),
(144,'Polaca'),
(145,'Portuguesa'),
(146,'Qatarí'),
(148,'Ruandesa'),
(147,'Rumano'),
(149,'Rusa'),
(57,'Salvadoreña'),
(150,'Samoana'),
(151,'Sancristobaleña'),
(153,'Santa Lucía'),
(154,'Santomense'),
(152,'Sanvicentina'),
(155,'Saotomense'),
(7,'Saudí'),
(156,'Senegalesa'),
(157,'Serbia'),
(158,'Seychellense'),
(159,'Sierraleonesa'),
(160,'Singapurense'),
(161,'Siria'),
(162,'Somalí'),
(163,'Sri Lanka'),
(164,'Suazilandesa'),
(165,'Sudafricana'),
(166,'Sudanesa'),
(167,'Sueca'),
(168,'Suiza'),
(48,'Surcoreana'),
(169,'Surinamesa'),
(170,'Tailandesa'),
(171,'Taiwanesa'),
(172,'Tanzana'),
(173,'Tayika'),
(174,'Timorense'),
(175,'Togolesa'),
(176,'Tonga'),
(177,'Trinitense'),
(178,'Tunecina'),
(179,'Turca'),
(180,'Turkmena'),
(181,'Tuvaluana'),
(182,'Ucraniana'),
(183,'Ugandesa'),
(184,'Uruguaya'),
(185,'Uzbeca'),
(186,'Vanuatuense'),
(187,'Vaticana'),
(188,'Venezolana'),
(189,'Vietnamita'),
(190,'Yemení'),
(191,'Yibutiana'),
(192,'Zambiana'),
(193,'Zimbabuense');
/*!40000 ALTER TABLE `nacionalidades` ENABLE KEYS */;
UNLOCK TABLES;

LOCK TABLES `tipo_familia` WRITE;
/*!40000 ALTER TABLE `tipo_familia` DISABLE KEYS */;
INSERT INTO `tipo_familia` (`id`, `nombre`) VALUES (4,'FAMILIAR A CARGO'),
(3,'HIJO'),
(1,'INDIVIDUAL'),
(2,'MATRIMONIO');
/*!40000 ALTER TABLE `tipo_familia` ENABLE KEYS */;
UNLOCK TABLES;

LOCK TABLES `listas_precios` WRITE;
/*!40000 ALTER TABLE `listas_precios` DISABLE KEYS */;
INSERT INTO `listas_precios` (`id`, `categoria_id`, `plan_id`, `precio`, `anio`, `tipo_familia_id`) VALUES (385,1,1,129227.71,2026,1),
(386,2,1,142152.28,2026,1),
(387,3,1,156365.48,2026,1),
(388,4,1,172002.26,2026,1),
(389,5,1,189198.79,2026,1),
(390,6,1,331103.86,2026,1),
(391,1,1,116303.16,2026,2),
(392,2,1,127933.11,2026,2),
(393,3,1,140729.87,2026,2),
(394,4,1,154800.96,2026,2),
(395,5,1,170281.30,2026,2),
(396,6,1,297991.07,2026,2),
(397,1,1,64613.27,2026,3),
(398,2,1,71075.56,2026,3),
(399,1,1,129227.71,2026,4),
(400,2,1,142152.28,2026,4),
(401,3,1,156365.48,2026,4),
(402,4,1,172002.26,2026,4),
(403,5,1,189198.79,2026,4),
(404,6,1,331103.86,2026,4),
(405,1,2,167996.63,2026,1),
(406,2,2,184794.26,2026,1),
(407,3,2,203275.84,2026,1),
(408,4,2,223601.38,2026,1),
(409,5,2,245960.82,2026,1),
(410,6,2,430433.82,2026,1),
(411,1,2,151240.79,2026,2),
(412,2,2,166312.70,2026,2),
(413,3,2,182945.51,2026,2),
(414,4,2,201241.97,2026,2),
(415,5,2,221363.31,2026,2),
(416,6,2,387388.16,2026,2),
(417,1,2,83995.34,2026,3),
(418,2,2,92395.93,2026,3),
(419,1,2,167996.63,2026,4),
(420,2,2,184794.26,2026,4),
(421,3,2,203275.84,2026,4),
(422,4,2,223601.38,2026,4),
(423,5,2,245960.82,2026,4),
(424,6,2,430433.82,2026,4),
(425,1,3,218395.50,2026,1),
(426,2,3,240234.21,2026,1),
(427,3,3,264257.27,2026,1),
(428,4,3,290680.86,2026,1),
(429,5,3,319748.59,2026,1),
(430,6,3,559561.22,2026,1),
(431,1,3,196553.19,2026,2),
(432,2,3,216209.96,2026,2),
(433,3,3,228229.26,2026,2),
(434,4,3,261611.94,2026,2),
(435,5,3,287773.96,2026,2),
(436,6,3,503605.33,2026,2),
(437,1,3,109195.95,2026,3),
(438,2,3,120115.31,2026,3),
(439,1,3,218395.50,2026,4),
(440,2,3,240234.21,2026,4),
(441,3,3,264257.27,2026,4),
(442,4,3,290680.86,2026,4),
(443,5,3,319748.59,2026,4),
(444,6,3,559561.22,2026,4);
/*!40000 ALTER TABLE `listas_precios` ENABLE KEYS */;
UNLOCK TABLES;
/*!40000 ALTER TABLE `promociones` DISABLE KEYS */;
-- Promociones de Cober. medios_pago (mapeo confirmado 2026-12-15):
--   id 1 Promo General 25%: la aplica cotizarLead a todos (promo id=1); sin medio, para no duplicarla.
--   id 2 DA 45% -> debito_cbu; id 4 DA TC 50% -> debito_tarjeta.
--   id 9 "Sin bonificación online" 0% -> efectivo,transferencia (un medio sin promo no se ofrece).
--   id 6 y 8 quedan sin medio (no aplican al cotizador de autogestión).
INSERT INTO `promociones` (`id`, `nombre`, `descripcion`, `descuento_porcentaje`, `tipo`, `medios_pago`, `activa`, `fecha_creacion`) VALUES (1,'Promo General','Descuento general del 25%',25.00,'descuento',NULL,1,'2025-06-05 12:38:58'),
(2,'Promo Débito Automático','Descuento del 45% por débito automático',45.00,'descuento','debito_cbu',1,'2025-06-05 12:38:58'),
(4,'Promo Débito Automático TC','Promocion tarjeta de credito',50.00,'descuento','debito_tarjeta',1,'2026-01-22 12:44:33'),
(6,'Adhesión a DA en cuenta','35% por adhesión a da en cuenta',35.00,'descuento',NULL,1,'2026-01-22 13:07:11'),
(8,'Beneficio Empleados','Cuota 0 para empleados y su grupo familiar (proceso comercial Empleados).',100.00,'descuento',NULL,1,'2026-12-14 13:06:08'),
(9,'Sin bonificación online','Efectivo o transferencia: sin descuento adicional a la Promo General',0.00,'descuento','efectivo,transferencia',1,'2026-12-15 00:00:00');
/*!40000 ALTER TABLE `promociones` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

