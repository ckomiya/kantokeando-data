// Cálculo de la cuenta regresiva (días y horas). Sin dependencias: lo usan el build y el navegador.

export type EstadoCuenta = 'falta' | 'curso' | 'fin';

export function estadoCuenta(inicio: number, fin: number, ahora: number): EstadoCuenta {
  if (ahora >= fin) return 'fin';
  if (ahora >= inicio) return 'curso';
  return 'falta';
}

const unidad = (n: number, uno: string, varios: string) => `<b>${n}</b> ${n === 1 ? uno : varios}`;

/** "Faltan 64 días y 5 horas" (HTML con los números en negrita). Solo días y horas, sin segundos. */
export function textoFalta(inicio: number, ahora: number): string {
  const horasTotales = Math.floor((inicio - ahora) / 3_600_000);
  const dias = Math.floor(horasTotales / 24);
  const horas = horasTotales % 24;
  if (dias === 0 && horas === 0) return 'Falta <b>menos de 1</b> hora';
  const partes = [dias > 0 ? unidad(dias, 'día', 'días') : '', horas > 0 ? unidad(horas, 'hora', 'horas') : ''].filter(Boolean);
  const total = dias * 24 + horas;
  return `${total === 1 || (dias === 1 && horas === 0) ? 'Falta' : 'Faltan'} ${partes.join(' y ')}`;
}
