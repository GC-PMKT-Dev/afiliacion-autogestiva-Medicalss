// Diccionario de nacionalidades del formulario de póliza (titular e integrantes).
// Mismos gentilicios que la tabla `nacionalidades` y que ya guardan las pólizas
// de los otros canales ("Argentina", "Paraguaya", "Venezolana"): se guarda el
// nombre tal cual, así el PDF, el backoffice y Sheets muestran el mismo valor.
// Orden: Argentina primero, después Latinoamérica y al final el resto (A-Z).

export const NACIONALIDAD_DEFAULT = 'Argentina'

const LATINOAMERICA = [
  'Argentina',
  'Venezolana',
  'Colombiana',
  'Brasileña',
  'Paraguaya',
  'Boliviana',
  'Peruana',
  'Uruguaya',
  'Chilena',
  'Ecuatoriana',
  'Guyanesa',
  'Surinamesa',
  'Mexicana',
  'Cubana',
  'Dominicana',
  'Haitiana',
  'Costarricense',
  'Guatemalteca',
  'Hondureña',
  'Nicaragüense',
  'Panameña',
  'Salvadoreña',
  'Beliceña',
]

const OTRAS = [
  'Afgana', 'Albanesa', 'Alemana', 'Andorrana', 'Angoleña', 'Antiguana', 'Argelina', 'Armenia', 'Australiana',
  'Austriaca', 'Azerbaiyana', 'Bahameña', 'Bahrainí', 'Bangladesí', 'Barbadense', 'Belga', 'Beninesa', 'Bielorrusa',
  'Birmana', 'Bosnia', 'Botsuana', 'Británica', 'Bruneana', 'Búlgara', 'Burkinesa', 'Burundesa', 'Butanesa',
  'Caboverdiana', 'Camboyana', 'Camerunesa', 'Canadiense', 'Centroafricana', 'Chadiana', 'Checa', 'China', 'Chipriota',
  'Comorense', 'Congoleña', 'Croata', 'Danesa', 'Dominiquesa', 'Egipcia', 'Emiratí', 'Eritrea', 'Eslovaca', 'Eslovena',
  'Española', 'Esrilanquesa', 'Estadounidense', 'Estonia', 'Etíope', 'Filipina', 'Finlandesa', 'Fiyiana', 'Francesa',
  'Gabonesa', 'Gambiana', 'Georgiana', 'Ghanesa', 'Granadina', 'Griega', 'Guineana', 'Ecuatoguineana', 'Bisauguineana',
  'Húngara', 'India', 'Indonesia', 'Iraní', 'Iraquí', 'Irlandesa', 'Islandesa', 'Israelí', 'Italiana', 'Jamaicana',
  'Japonesa', 'Jordana', 'Kazaja', 'Keniata', 'Kirguís', 'Kiribatiana', 'Kuwaití', 'Laosiana', 'Lesotense', 'Letona',
  'Libanesa', 'Liberiana', 'Libia', 'Liechtensteiniana', 'Lituana', 'Luxemburguesa', 'Macedonia', 'Malasia', 'Malauí',
  'Maldiva', 'Maliense', 'Maltesa', 'Marfileña', 'Marroquí', 'Marshallina', 'Mauriciana', 'Mauritana', 'Micronesia',
  'Moldava', 'Monegasca', 'Mongola', 'Montenegrina', 'Mozambiqueña', 'Namibia', 'Nauruana', 'Neerlandesa',
  'Neozelandesa', 'Nepalí', 'Nigeriana', 'Nigerina', 'Norcoreana', 'Noruega', 'Omana', 'Palaosiana', 'Palestina',
  'Papú', 'Paquistaní', 'Polaca', 'Portuguesa', 'Qatarí', 'Ruandesa', 'Rumana', 'Rusa', 'Samoana', 'Sancristobaleña',
  'Santalucense', 'Santomense', 'Sanvicentina', 'Saudí', 'Senegalesa', 'Serbia', 'Seychellense', 'Sierraleonesa',
  'Singapurense', 'Siria', 'Somalí', 'Suazilandesa', 'Sudafricana', 'Sudanesa', 'Sueca', 'Suiza', 'Surcoreana',
  'Tailandesa', 'Taiwanesa', 'Tanzana', 'Tayika', 'Timorense', 'Togolesa', 'Tongana', 'Trinitense', 'Tunecina', 'Turca',
  'Turkmena', 'Tuvaluana', 'Ucraniana', 'Ugandesa', 'Uzbeca', 'Vanuatuense', 'Vaticana', 'Vietnamita', 'Yemení',
  'Yibutiana', 'Zambiana', 'Zimbabuense',
].sort((a, b) => a.localeCompare(b, 'es'))

const aOpcion = (n: string) => ({ value: n, label: n })

/** Grupos para el <select> (optgroup): la región arriba, el resto abajo. */
export const NACIONALIDADES_GRUPOS = [
  { label: 'Argentina y Latinoamérica', options: LATINOAMERICA.map(aOpcion) },
  { label: 'Otras nacionalidades', options: OTRAS.map(aOpcion) },
]

export const NACIONALIDADES = [...LATINOAMERICA, ...OTRAS]

const clave = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()

const POR_CLAVE = new Map(NACIONALIDADES.map((n) => [clave(n), n]))

/**
 * Lleva un valor guardado al del diccionario (sin importar mayúsculas ni
 * tildes). Los borradores viejos guardaban 'argentina' / 'otra': 'argentina'
 * pasa a "Argentina" y lo que no está en el diccionario queda vacío para elegir.
 */
export function normalizarNacionalidad(valor: unknown): string {
  if (typeof valor !== 'string' || !valor.trim()) return ''
  return POR_CLAVE.get(clave(valor)) ?? ''
}
