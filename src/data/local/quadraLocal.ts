import { Modalidade, Quadra } from '../../domain/models';
import { obterBanco } from './database';

interface LinhaLocal {
  id: string;
  gestor_id: string;
  nome: string;
  modalidade: string;
  coberta: number;
  preco_hora: number;
  hora_abertura: number;
  hora_fechamento: number;
  endereco: string;
  latitude: number | null;
  longitude: number | null;
  ativa: number;
}

function deLinha(l: LinhaLocal): Quadra {
  return {
    id: l.id,
    gestorId: l.gestor_id,
    nome: l.nome,
    modalidade: l.modalidade as Modalidade,
    coberta: l.coberta === 1,
    precoHora: l.preco_hora,
    horaAbertura: l.hora_abertura,
    horaFechamento: l.hora_fechamento,
    endereco: l.endereco,
    latitude: l.latitude,
    longitude: l.longitude,
    ativa: l.ativa === 1,
  };
}

const INSERIR = `INSERT OR REPLACE INTO quadras
  (id, gestor_id, nome, modalidade, coberta, preco_hora, hora_abertura, hora_fechamento, endereco, latitude, longitude, ativa)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function parametros(q: Quadra) {
  return [
    q.id, q.gestorId, q.nome, q.modalidade, q.coberta ? 1 : 0, q.precoHora,
    q.horaAbertura, q.horaFechamento, q.endereco, q.latitude, q.longitude, q.ativa ? 1 : 0,
  ];
}

export const quadraLocal = {
  async listar(): Promise<Quadra[]> {
    const banco = await obterBanco();
    const linhas = await banco.getAllAsync<LinhaLocal>('SELECT * FROM quadras ORDER BY nome');
    return linhas.map(deLinha);
  },

  async buscarPorId(id: string): Promise<Quadra | null> {
    const banco = await obterBanco();
    const linha = await banco.getFirstAsync<LinhaLocal>('SELECT * FROM quadras WHERE id = ?', id);
    return linha ? deLinha(linha) : null;
  },

  async substituirTodas(quadras: Quadra[]): Promise<void> {
    const banco = await obterBanco();
    await banco.withTransactionAsync(async () => {
      await banco.runAsync('DELETE FROM quadras');
      for (const q of quadras) {
        await banco.runAsync(INSERIR, parametros(q));
      }
    });
  },

  async salvar(quadra: Quadra): Promise<void> {
    const banco = await obterBanco();
    await banco.runAsync(INSERIR, parametros(quadra));
  },

  async remover(id: string): Promise<void> {
    const banco = await obterBanco();
    await banco.runAsync('DELETE FROM quadras WHERE id = ?', id);
  },
};
