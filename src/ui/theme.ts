/**
 * Cores com contraste mínimo de 4,5:1 sobre o fundo (WCAG 2.1 AA, RNF04)
 * e alvos de toque de 48 dp (RNF04 / Material Design 3).
 */
export const cores = {
  primaria: '#0B5D3B',
  primariaClara: '#E3F1EA',
  sobrePrimaria: '#FFFFFF',
  fundo: '#F5F7F6',
  superficie: '#FFFFFF',
  texto: '#1B1F1D',
  textoSecundario: '#4A524E',
  borda: '#B8C2BD',
  erro: '#B3261E',
  erroClaro: '#FCE8E6',
  aviso: '#7A4F01',
  avisoClaro: '#FFF4DB',
  ocupado: '#5F6B66',
  ocupadoClaro: '#E6E9E8',
};

export const espaco = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

export const ALVO_TOQUE_MIN = 48;

export const tipografia = {
  titulo: { fontSize: 22, fontWeight: '700' as const, color: cores.texto },
  subtitulo: { fontSize: 17, fontWeight: '600' as const, color: cores.texto },
  corpo: { fontSize: 15, color: cores.texto },
  legenda: { fontSize: 13, color: cores.textoSecundario },
};
