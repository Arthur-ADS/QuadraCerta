/**
 * Regras de negócio do QuadraCerta (RN1 a RN6).
 * Funções puras: não acessam rede nem banco, o que permite testá-las isoladamente.
 * As mesmas regras são reforçadas no servidor (supabase/schema.sql).
 */
import { adicionarDias, diferencaEmDias, hojeISO, inicioDaReserva, inicioDaSemana } from './datetime';
import { Intervalo, Perfil, Quadra, QuadraInput, Reserva, StatusReserva } from './models';

export const LIMITE_RESERVAS_SEMANA = 3;
export const ANTECEDENCIA_CANCELAMENTO_HORAS = 2;
export const JANELA_MAXIMA_DIAS = 30;
export const DURACOES_PERMITIDAS = [1, 2] as const;

export type CodigoRegra = 'RN1' | 'RN2' | 'RN3' | 'RN4' | 'RN5' | 'RN6';

export class RegraNegocioError extends Error {
  constructor(
    public readonly codigo: CodigoRegra,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'RegraNegocioError';
  }
}

export function haSobreposicao(a: Intervalo, b: Intervalo): boolean {
  return a.horaInicio < b.horaFim && b.horaInicio < a.horaFim;
}

export interface NovaReservaParams {
  quadra: Quadra;
  data: string;
  horaInicio: number;
  duracao: number;
  /** Horários já ocupados na quadra e data escolhidas */
  ocupados: Intervalo[];
  /** Reservas do jogador (para RN3) */
  reservasDoJogador: Reserva[];
  agora: Date;
  /** Na remarcação, a própria reserva é desconsiderada em RN1 e RN3 */
  reservaEmEdicao?: Reserva;
}

export interface ReservaValidada {
  horaFim: number;
  valorTotal: number;
}

/** Valida a criação ou remarcação de uma reserva. Lança RegraNegocioError. */
export function validarNovaReserva(p: NovaReservaParams): ReservaValidada {
  const { quadra, data, horaInicio, duracao, agora, reservaEmEdicao } = p;

  if (!quadra.ativa) {
    throw new RegraNegocioError('RN6', 'Esta quadra está desativada e não aceita reservas.');
  }

  if (!Number.isInteger(horaInicio) || !(DURACOES_PERMITIDAS as readonly number[]).includes(duracao)) {
    throw new RegraNegocioError('RN4', 'A reserva deve começar em hora cheia e durar 1 ou 2 horas.');
  }

  const horaFim = horaInicio + duracao;
  if (horaInicio < quadra.horaAbertura || horaFim > quadra.horaFechamento) {
    throw new RegraNegocioError(
      'RN4',
      `A quadra funciona das ${quadra.horaAbertura}h às ${quadra.horaFechamento}h.`,
    );
  }

  if (inicioDaReserva(data, horaInicio).getTime() <= agora.getTime()) {
    throw new RegraNegocioError('RN5', 'Não é possível reservar um horário que já passou.');
  }
  if (diferencaEmDias(hojeISO(agora), data) > JANELA_MAXIMA_DIAS) {
    throw new RegraNegocioError('RN5', `Reservas podem ser feitas com até ${JANELA_MAXIMA_DIAS} dias de antecedência.`);
  }

  const novo: Intervalo = { horaInicio, horaFim };
  const ocupados = p.ocupados.filter(
    (o) =>
      !(
        reservaEmEdicao &&
        reservaEmEdicao.quadraId === quadra.id &&
        reservaEmEdicao.data === data &&
        o.horaInicio === reservaEmEdicao.horaInicio &&
        o.horaFim === reservaEmEdicao.horaFim
      ),
  );
  if (ocupados.some((o) => haSobreposicao(o, novo))) {
    throw new RegraNegocioError('RN1', 'Este horário já está ocupado. Escolha outro horário.');
  }

  const semana = inicioDaSemana(data);
  const ativasNaSemana = p.reservasDoJogador.filter(
    (r) => r.status === 'ATIVA' && r.id !== reservaEmEdicao?.id && inicioDaSemana(r.data) === semana,
  ).length;
  if (ativasNaSemana >= LIMITE_RESERVAS_SEMANA) {
    throw new RegraNegocioError(
      'RN3',
      `Você já tem ${LIMITE_RESERVAS_SEMANA} reservas ativas nesta semana (limite de RN3).`,
    );
  }

  return { horaFim, valorTotal: quadra.precoHora * duracao };
}

export interface Permissao {
  permitido: boolean;
  motivo?: string;
}

/** RN2: jogador cancela/remarca até 2 h antes; gestor cancela a qualquer momento. */
export function podeAlterarReserva(reserva: Reserva, perfil: Perfil, agora: Date): Permissao {
  if (statusExibicao(reserva, agora) !== 'ATIVA') {
    return { permitido: false, motivo: 'Apenas reservas ativas podem ser alteradas.' };
  }
  if (perfil === 'GESTOR') {
    return { permitido: true };
  }
  const limite = inicioDaReserva(reserva.data, reserva.horaInicio).getTime() - ANTECEDENCIA_CANCELAMENTO_HORAS * 3600_000;
  if (agora.getTime() > limite) {
    return {
      permitido: false,
      motivo: `Alterações só são permitidas até ${ANTECEDENCIA_CANCELAMENTO_HORAS} horas antes do início (RN2).`,
    };
  }
  return { permitido: true };
}

/** Uma reserva ativa cujo horário já terminou é exibida como concluída. */
export function statusExibicao(reserva: Reserva, agora: Date): StatusReserva {
  if (reserva.status !== 'ATIVA') return reserva.status;
  const fim = inicioDaReserva(reserva.data, reserva.horaFim);
  return fim.getTime() <= agora.getTime() ? 'CONCLUIDA' : 'ATIVA';
}

/** RN6: só exclui quadra sem reservas ativas futuras. */
export function podeExcluirQuadra(reservasDaQuadra: Reserva[], agora: Date): Permissao {
  const temFutura = reservasDaQuadra.some(
    (r) => r.status === 'ATIVA' && inicioDaReserva(r.data, r.horaInicio).getTime() > agora.getTime(),
  );
  return temFutura
    ? { permitido: false, motivo: 'A quadra tem reservas futuras. Desative-a em vez de excluir (RN6).' }
    : { permitido: true };
}

export type SituacaoHorario = 'livre' | 'ocupado' | 'passado';

export interface HorarioAgenda {
  hora: number;
  situacao: SituacaoHorario;
}

/** Monta a agenda do dia, hora a hora, dentro do funcionamento da quadra. */
export function montarAgenda(quadra: Quadra, data: string, ocupados: Intervalo[], agora: Date): HorarioAgenda[] {
  const agenda: HorarioAgenda[] = [];
  for (let hora = quadra.horaAbertura; hora < quadra.horaFechamento; hora++) {
    let situacao: SituacaoHorario = 'livre';
    if (inicioDaReserva(data, hora).getTime() <= agora.getTime()) {
      situacao = 'passado';
    } else if (ocupados.some((o) => haSobreposicao(o, { horaInicio: hora, horaFim: hora + 1 }))) {
      situacao = 'ocupado';
    }
    agenda.push({ hora, situacao });
  }
  return agenda;
}

/** Datas em que é possível reservar (hoje até hoje + 30 dias). */
export function datasReservaveis(agora: Date): string[] {
  const hoje = hojeISO(agora);
  return Array.from({ length: JANELA_MAXIMA_DIAS + 1 }, (_, i) => adicionarDias(hoje, i));
}

export type ErrosQuadra = Partial<Record<keyof QuadraInput, string>>;

/** Validação de entrada do formulário de quadra. Retorna objeto vazio se válido. */
export function validarQuadra(q: QuadraInput): ErrosQuadra {
  const erros: ErrosQuadra = {};
  const nome = q.nome.trim();
  if (nome.length < 3 || nome.length > 60) erros.nome = 'Informe um nome entre 3 e 60 caracteres.';
  if (!Number.isFinite(q.precoHora) || q.precoHora <= 0) erros.precoHora = 'Informe um preço por hora maior que zero.';
  if (q.precoHora > 9999) erros.precoHora = 'Preço por hora acima do permitido.';
  if (!Number.isInteger(q.horaAbertura) || q.horaAbertura < 0 || q.horaAbertura > 23) {
    erros.horaAbertura = 'Use uma hora entre 0 e 23.';
  }
  if (!Number.isInteger(q.horaFechamento) || q.horaFechamento < 1 || q.horaFechamento > 24) {
    erros.horaFechamento = 'Use uma hora entre 1 e 24.';
  } else if (!erros.horaAbertura && q.horaAbertura >= q.horaFechamento) {
    erros.horaFechamento = 'O fechamento deve ser depois da abertura.';
  }
  const endereco = q.endereco.trim();
  if (endereco.length < 5 || endereco.length > 120) erros.endereco = 'Informe o endereço (5 a 120 caracteres).';
  return erros;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface DadosCadastro {
  nome: string;
  email: string;
  senha: string;
  confirmacaoSenha: string;
}

export function validarCadastro(d: DadosCadastro): Partial<Record<keyof DadosCadastro, string>> {
  const erros: Partial<Record<keyof DadosCadastro, string>> = {};
  if (d.nome.trim().length < 2) erros.nome = 'Informe seu nome.';
  if (!EMAIL_REGEX.test(d.email.trim())) erros.email = 'Informe um e-mail válido.';
  if (d.senha.length < 6) erros.senha = 'A senha deve ter pelo menos 6 caracteres.';
  if (d.confirmacaoSenha !== d.senha) erros.confirmacaoSenha = 'As senhas não conferem.';
  return erros;
}

export function emailValido(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}
