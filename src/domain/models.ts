export type Perfil = 'JOGADOR' | 'GESTOR';

export type StatusReserva = 'ATIVA' | 'CANCELADA' | 'CONCLUIDA';

export const MODALIDADES = ['FUTSAL', 'SOCIETY', 'VOLEI', 'BEACH_TENNIS', 'TENIS', 'BASQUETE'] as const;

export type Modalidade = (typeof MODALIDADES)[number];

export const ROTULO_MODALIDADE: Record<Modalidade, string> = {
  FUTSAL: 'Futsal',
  SOCIETY: 'Society',
  VOLEI: 'Vôlei',
  BEACH_TENNIS: 'Beach tennis',
  TENIS: 'Tênis',
  BASQUETE: 'Basquete',
};

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
}

export interface Quadra {
  id: string;
  gestorId: string;
  nome: string;
  modalidade: Modalidade;
  coberta: boolean;
  precoHora: number;
  horaAbertura: number;
  horaFechamento: number;
  endereco: string;
  latitude: number | null;
  longitude: number | null;
  ativa: boolean;
}

/** Dados informados no formulário de quadra (sem id e sem dono). */
export type QuadraInput = Omit<Quadra, 'id' | 'gestorId'>;

export interface Reserva {
  id: string;
  quadraId: string;
  jogadorId: string;
  /** Data no formato AAAA-MM-DD */
  data: string;
  horaInicio: number;
  horaFim: number;
  valorTotal: number;
  status: StatusReserva;
  quadraNome?: string;
  jogadorNome?: string;
}

export interface Intervalo {
  horaInicio: number;
  horaFim: number;
}

/** Indica se os dados vieram do servidor ou do cache local (sem conexão). */
export type OrigemDados = 'remoto' | 'cache';

export interface ResultadoConsulta<T> {
  dados: T;
  origem: OrigemDados;
}
