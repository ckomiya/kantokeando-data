// Cálculo de la cuenta regresiva (cronómetro). Sin dependencias: lo usan el build y el navegador.

export type EstadoCuenta = 'falta' | 'curso' | 'fin';

export function estadoCuenta(inicio: number, fin: number, ahora: number): EstadoCuenta {
  if (ahora >= fin) return 'fin';
  if (ahora >= inicio) return 'curso';
  return 'falta';
}

const dos = (n: number) => String(n).padStart(2, '0');

/** Cronómetro en HTML: "Faltan 63 : 19 : 08 : 41" con etiquetas (días, horas, min, seg) bajo cada número. */
export function textoFalta(inicio: number, ahora: number): string {
  const seg = Math.max(0, Math.floor((inicio - ahora) / 1000));
  const d = Math.floor(seg / 86_400);
  const h = Math.floor((seg % 86_400) / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  const bloque = (n: string, et: string) => `<span class="blq"><b>${n}</b><small>${et}</small></span>`;
  const sep = '<span class="sep" aria-hidden="true">:</span>';
  return `<span class="faltan">Faltan</span> ${[bloque(String(d), 'días'), bloque(dos(h), 'horas'), bloque(dos(m), 'min'), bloque(dos(s), 'seg')].join(sep)}`;
}

/** Texto plano para lectores de pantalla: "Faltan 64 días y 5 horas" (se actualiza cada minuto, no cada segundo). */
export function textoFaltaLector(inicio: number, ahora: number): string {
  const horasTotales = Math.floor((inicio - ahora) / 3_600_000);
  const dias = Math.floor(horasTotales / 24);
  const horas = horasTotales % 24;
  if (dias === 0 && horas === 0) return 'Falta menos de 1 hora';
  const u = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  const partes = [dias > 0 ? u(dias, 'día', 'días') : '', horas > 0 ? u(horas, 'hora', 'horas') : ''].filter(Boolean);
  return `${dias === 1 && horas === 0 ? 'Falta' : 'Faltan'} ${partes.join(' y ')}`;
}
