import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { configuracaoValida, SUPABASE_ANON_KEY, SUPABASE_URL } from '../../config/env';

// Sem configuração, o cliente é criado com valores neutros e o app exibe
// uma tela de configuração pendente (ver App.tsx).
export const supabase = createClient(
  configuracaoValida ? SUPABASE_URL : 'https://configuracao-pendente.supabase.co',
  configuracaoValida ? SUPABASE_ANON_KEY : 'configuracao-pendente',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// Renova o token apenas com o app em primeiro plano (recomendação do Supabase).
AppState.addEventListener('change', (estado) => {
  if (estado === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
