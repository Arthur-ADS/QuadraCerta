import { ResultadoConsulta } from '../../domain/models';
import { estaOnline } from '../../services/conectividade';
import { ErroApp, traduzirErro } from '../remote/erros';

/** Operações de escrita exigem conexão para garantir as regras no servidor (RNF06). */
export async function exigirConexao(): Promise<void> {
  if (!(await estaOnline())) {
    throw new ErroApp('Você está sem conexão. Esta operação precisa de internet.', 'rede');
  }
}

/**
 * Consulta o servidor e atualiza o cache local. Sem conexão (ou com falha de
 * rede), devolve o que estiver no cache, indicando a origem dos dados (R5).
 */
export async function consultarComCache<T>(
  buscarRemoto: () => Promise<T>,
  salvarCache: (dados: T) => Promise<void>,
  lerCache: () => Promise<T>,
): Promise<ResultadoConsulta<T>> {
  if (await estaOnline()) {
    try {
      const dados = await buscarRemoto();
      await salvarCache(dados);
      return { dados, origem: 'remoto' };
    } catch (erro) {
      const traduzido = traduzirErro(erro);
      if (traduzido.tipo !== 'rede') throw traduzido;
    }
  }
  return { dados: await lerCache(), origem: 'cache' };
}
