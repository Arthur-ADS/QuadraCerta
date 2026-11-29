/**
 * Utilitários de data. Datas de reserva são tratadas como texto AAAA-MM-DD
 * no fuso do aparelho, evitando conversões indevidas para UTC.
 */

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function doisDigitos(valor: number): string {
  return String(valor).padStart(2, '0');
}

export function paraISO(data: Date): string {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

export function deISO(iso: string): Date {
  const [ano, mes, dia] = iso.split('-').map(Number);
  return new Date(ano, mes - 1, dia);
}

export function hojeISO(agora: Date = new Date()): string {
  return paraISO(agora);
}

export function adicionarDias(iso: string, dias: number): string {
  const data = deISO(iso);
  data.setDate(data.getDate() + dias);
  return paraISO(data);
}

export function diferencaEmDias(deIso: string, ateIso: string): number {
  const umDia = 24 * 60 * 60 * 1000;
  return Math.round((deISO(ateIso).getTime() - deISO(deIso).getTime()) / umDia);
}

/** Segunda-feira da semana da data informada (semana de segunda a domingo). */
export function inicioDaSemana(iso: string): string {
  const data = deISO(iso);
  const diaSemana = data.getDay(); // 0 = domingo
  const recuo = diaSemana === 0 ? 6 : diaSemana - 1;
  return adicionarDias(iso, -recuo);
}

export function inicioDaReserva(dataIso: string, hora: number): Date {
  const data = deISO(dataIso);
  data.setHours(hora, 0, 0, 0);
  return data;
}

/** Ex.: "sáb, 10/10" */
export function formatarDataCurta(iso: string): string {
  const data = deISO(iso);
  return `${DIAS_SEMANA[data.getDay()]}, ${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}`;
}

export function formatarIntervalo(horaInicio: number, horaFim: number): string {
  return `${horaInicio}h–${horaFim}h`;
}

export function formatarMoeda(valor: number): string {
  return `R$ ${valor.toFixed(2).replace('.', ',')}`;
}
