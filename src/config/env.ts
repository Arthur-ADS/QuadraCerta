/**
 * Configuração lida de variáveis de ambiente (arquivo .env, não versionado).
 * Veja .env.example. A chave "anon" do Supabase é pública por natureza;
 * a proteção dos dados é feita pelas políticas RLS do banco.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const configuracaoValida = SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY.length > 20;

export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

export const TEMPO_LIMITE_REDE_MS = 10000;
