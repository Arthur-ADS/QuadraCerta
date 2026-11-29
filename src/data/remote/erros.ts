/**
 * Converte erros do Supabase, do PostgreSQL e da rede em mensagens
 * compreensíveis para o usuário (R10).
 */
import { RegraNegocioError } from '../../domain/rules';

export class ErroApp extends Error {
  constructor(
    mensagem: string,
    public readonly tipo: 'rede' | 'regra' | 'permissao' | 'validacao' | 'autenticacao' | 'desconhecido',
  ) {
    super(mensagem);
    this.name = 'ErroApp';
  }
}

interface ErroBruto {
  code?: string;
  message?: string;
  status?: number;
}

const MENSAGENS_AUTH: Array<[RegExp, string]> = [
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed/i, 'Confirme seu e-mail pelo link enviado antes de entrar.'],
  [/already registered|already exists/i, 'Já existe uma conta com este e-mail.'],
  [/password should be at least/i, 'A senha deve ter pelo menos 6 caracteres.'],
  [/rate limit|too many requests/i, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'],
];

export function traduzirErro(erro: unknown): ErroApp {
  if (erro instanceof ErroApp) return erro;
  if (erro instanceof RegraNegocioError) return new ErroApp(erro.message, 'regra');

  const e = (erro ?? {}) as ErroBruto;
  const mensagem = e.message ?? '';

  if (/network request failed|failed to fetch|fetch failed|aborted|timeout/i.test(mensagem)) {
    return new ErroApp('Sem conexão com o servidor. Verifique sua internet e tente novamente.', 'rede');
  }

  // Violação da exclusion constraint de RN1 (outra pessoa reservou antes)
  if (e.code === '23P01') {
    return new ErroApp('Este horário acabou de ser reservado por outra pessoa. Escolha outro.', 'regra');
  }

  // Mensagens das funções do banco começam com o código da regra (ex.: "RN3: ...")
  const regra = mensagem.match(/^(RN\d|PERMISSAO|RESERVA_INATIVA|STATUS_INVALIDO|QUADRA_INEXISTENTE):\s*(.+)$/);
  if (regra) {
    const texto = regra[2].charAt(0).toUpperCase() + regra[2].slice(1);
    return new ErroApp(texto, regra[1] === 'PERMISSAO' ? 'permissao' : 'regra');
  }

  if (e.code === '42501') return new ErroApp('Você não tem permissão para esta operação.', 'permissao');
  if (e.code === '23514' || e.code === '22P02') return new ErroApp('Há dados inválidos. Revise os campos.', 'validacao');
  if (e.code === '23505') return new ErroApp('Registro já existente.', 'validacao');

  for (const [padrao, texto] of MENSAGENS_AUTH) {
    if (padrao.test(mensagem)) return new ErroApp(texto, 'autenticacao');
  }

  return new ErroApp('Ocorreu um erro inesperado. Tente novamente.', 'desconhecido');
}
