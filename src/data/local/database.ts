/**
 * Banco local (SQLite) usado como cache para consulta sem conexão (R5).
 * O servidor (Supabase) é a fonte oficial; o cache é atualizado a cada
 * consulta bem-sucedida e limpo ao sair da conta.
 */
import { openDatabaseAsync, SQLiteDatabase } from 'expo-sqlite';

let bancoPromise: Promise<SQLiteDatabase> | null = null;

const ESQUEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS quadras (
  id TEXT PRIMARY KEY NOT NULL,
  gestor_id TEXT NOT NULL,
  nome TEXT NOT NULL,
  modalidade TEXT NOT NULL,
  coberta INTEGER NOT NULL,
  preco_hora REAL NOT NULL,
  hora_abertura INTEGER NOT NULL,
  hora_fechamento INTEGER NOT NULL,
  endereco TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  ativa INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reservas (
  id TEXT PRIMARY KEY NOT NULL,
  quadra_id TEXT NOT NULL,
  jogador_id TEXT NOT NULL,
  data TEXT NOT NULL,
  hora_inicio INTEGER NOT NULL,
  hora_fim INTEGER NOT NULL,
  valor_total REAL NOT NULL,
  status TEXT NOT NULL,
  quadra_nome TEXT,
  jogador_nome TEXT
);
CREATE TABLE IF NOT EXISTS lembretes (
  reserva_id TEXT PRIMARY KEY NOT NULL,
  notificacao_id TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS metadados (
  chave TEXT PRIMARY KEY NOT NULL,
  valor TEXT NOT NULL
);
`;

async function abrir(): Promise<SQLiteDatabase> {
  const banco = await openDatabaseAsync('quadracerta.db');
  await banco.execAsync(ESQUEMA);
  return banco;
}

export function obterBanco(): Promise<SQLiteDatabase> {
  if (!bancoPromise) {
    bancoPromise = abrir().catch((erro) => {
      bancoPromise = null;
      throw erro;
    });
  }
  return bancoPromise;
}

export async function limparCache(): Promise<void> {
  const banco = await obterBanco();
  await banco.execAsync('DELETE FROM quadras; DELETE FROM reservas; DELETE FROM metadados;');
}

export async function registrarSincronizacao(chave: string): Promise<void> {
  const banco = await obterBanco();
  await banco.runAsync(
    'INSERT OR REPLACE INTO metadados (chave, valor) VALUES (?, ?)',
    chave,
    new Date().toISOString(),
  );
}

export async function ultimaSincronizacao(chave: string): Promise<Date | null> {
  const banco = await obterBanco();
  const linha = await banco.getFirstAsync<{ valor: string }>('SELECT valor FROM metadados WHERE chave = ?', chave);
  return linha ? new Date(linha.valor) : null;
}
