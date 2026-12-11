// Contenido editable de la portada: carrusel de avisos y video temporal.
// Quitar un aviso = borrar su entrada. `hasta` (opcional) es el último instante en que se muestra
// (ISO con zona; Lima es UTC-5 todo el año); pasado ese momento desaparece solo.

export type Aviso = {
  imagen: string;   // ruta en web/public/avisos/
  alt: string;      // las imágenes llevan texto: repetirlo completo aquí
  href?: string;    // enlace opcional al hacer clic
  hasta?: string;
};

export const AVISOS: Aviso[] = [
  {
    imagen: '/avisos/aprende-gateball.webp',
    alt: '¿Te gustaría aprender Gateball? Aprende a jugar con nosotros e inscríbete en nuestras clases gratuitas. Escríbenos por WhatsApp para mayor información: 999 078 274 o 991 321 216.',
    href: 'https://wa.me/51999078274',
  },
  {
    imagen: '/avisos/panamericano-2027.webp',
    alt: 'III Panamericano de Gateball, Perú 2027. Fecha: 13 al 14 de febrero de 2027. Lugar: Asociación Estadio La Unión (AELU), Av. Cipriano Dulanto cdra. 19, Pueblo Libre.',
    hasta: '2027-02-14T23:59:59-05:00',
  },
];

// Cuenta regresiva de la portada (días y horas). `inicio` en hora de Lima (UTC-5); durante el evento muestra
// "en curso" y pasado `hasta` desaparece sola. Para otro campeonato basta cambiar estos datos.
export const CUENTA_REGRESIVA = {
  titulo: 'III Panamericano de Gateball',
  inicio: '2027-02-13T08:00:00-05:00',
  hasta: '2027-02-14T23:59:59-05:00',
  href: '/cronograma/',
};

// Sección temporal con un video de YouTube (se reproduce con youtube-nocookie al hacer clic).
export const VIDEO_TEMPORAL = {
  id: 'QysGoPI_Rjs',
  titulo: 'III Panamericano de Gateball Perú 2027',
  descripcion: 'Presentación del campeonato: 13 y 14 de febrero de 2027 en AELU, Pueblo Libre.',
  hasta: '2027-02-14T23:59:59-05:00',
};
