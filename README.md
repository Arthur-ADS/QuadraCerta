# QuadraCerta

Aplicativo móvel para reserva de quadras e espaços esportivos, feito no Projeto Integrador ADS 2026/2 da PUC Goiás.

- **Jogador:** busca quadras com filtros, distância e previsão de chuva; reserva, remarca e cancela horários.
- **Gestor:** cadastra e administra quadras, acompanha as reservas recebidas e vê um painel de ocupação e receita.

Autor: Arthur Vanzin Gonçalves (equipe unipessoal).

## Pilha tecnológica

| Camada | Tecnologia |
| --- | --- |
| App | React Native 0.88 + Expo SDK 58, TypeScript |
| Navegação | React Navigation (native stack + bottom tabs) |
| Persistência local | expo-sqlite (cache para uso sem conexão) |
| Backend | Supabase: Auth, PostgreSQL, RLS e triggers |
| API externa | Open-Meteo (previsão de chuva, sem chave) |
| Recursos nativos | expo-location (quadras próximas) e expo-notifications (lembrete 1 h antes) |
| Testes | Jest (regras de domínio) e SQL (regras e RLS no banco) |
| Build | EAS Build (APK) |

## Arquitetura

```
src/
  domain/        modelos, regras de negócio RN1–RN6, cálculo do painel (funções puras, testadas)
  data/
    local/       SQLite: esquema e acesso às tabelas de cache
    remote/      cliente Supabase, mapeamento de linhas e tradução de erros
    repositories/ coordenam remoto + cache (consulta offline, escrita só online)
  services/      conectividade, previsão do tempo, localização, lembretes
  ui/
    screens/     9 telas (T1–T9)
    viewmodels/  hooks com o estado e a lógica de cada tela (MVVM)
    components/  componentes reutilizáveis e acessíveis
    navigation/  navegação por perfil
supabase/
  schema.sql     tabelas, constraints, triggers de regras, RLS
  seed.sql       quadras de demonstração
  tests/         testes das regras no banco (PostgreSQL local)
```

As regras de negócio rodam em dois lugares. No app, dão retorno imediato ao usuário. No banco, garantem a integridade dos dados. A RN1 (sem sobreposição) é garantida por uma *exclusion constraint* do PostgreSQL, que impede duas reservas ativas com intervalos sobrepostos na mesma quadra e data, mesmo em requisições simultâneas.

## Pré-requisitos

- Node.js 20 ou superior
- Conta gratuita no [Supabase](https://supabase.com) e no [Expo](https://expo.dev)
- Celular Android com o app **Expo Go** (para desenvolvimento) ou para instalar o APK

## Configuração do backend (Supabase)

1. Crie um projeto no Supabase.
2. No **SQL Editor**, execute o conteúdo de `supabase/schema.sql`.
3. Em **Authentication → Sign In / Providers → Email**, desative **Confirm email**, para que o cadastro já faça login (recomendado para testes).
4. Em **Project Settings → API Keys**, copie a chave **publishable** (`sb_publishable_...`); a *Project URL* aparece no botão **Connect** do topo do painel. Projetos antigos mostram a chave *anon* (legada), que funciona igual.

## Execução em desenvolvimento

```bash
git clone https://github.com/Arthur-ADS/QuadraCerta.git
cd QuadraCerta
npm install
cp .env.example .env      # preencha com a URL e a chave anon do Supabase
npx expo start            # leia o QR code com o Expo Go
```

### Dados de demonstração

1. No app, crie a conta **gestor** `gestor@quadracerta.app` (perfil Gestor) e uma conta **jogador** `jogador@quadracerta.app` (perfil Jogador).
2. No SQL Editor do Supabase, execute `supabase/seed.sql` para cadastrar quatro quadras em Goiânia para o gestor.

As credenciais de teste de cada perfil estão no relatório técnico final.

## Gerar o APK (R14)

```bash
npm install -g eas-cli
eas login
eas init                                   # vincula o projeto à sua conta Expo
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://SEU-PROJETO.supabase.co" --environment preview --visibility plaintext
eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "sb_publishable_..." --environment preview --visibility plaintext
eas build -p android --profile preview
```

Ao final, o EAS mostra um link e um QR code para baixar o `.apk`. Instale-o no celular (permita "instalar apps de fontes desconhecidas").

## Testes

```bash
npm test            # 23 testes unitários das regras de negócio e do painel
npm run typecheck   # verificação de tipos
npm run test:db     # 31 testes das regras e da RLS no banco (requer PostgreSQL local com btree_gist)
```

## Administração

- **Usuários:** são gerenciados em *Authentication → Users* no Supabase. O perfil (JOGADOR ou GESTOR) fica na tabela `usuarios` e é definido no cadastro.
- **Trocar o perfil de um usuário:** `update usuarios set perfil = 'GESTOR' where email = '...';`
- **Consultar reservas:** *Table Editor → reservas*. Reservas canceladas permanecem no histórico.
- **Segurança:** toda tabela tem RLS ativa. O gestor só altera as próprias quadras; o jogador só vê e altera as próprias reservas. A agenda pública usa a função `horarios_ocupados`, que não expõe quem reservou.
- **Credenciais:** o arquivo `.env` não é versionado. A chave *publishable* (ou *anon*, nos projetos antigos) é pública por natureza, e a proteção dos dados vem das políticas RLS. Nunca use a chave *secret* (ou *service_role*) no app.

## Comportamento sem conexão (R5)

- Listas de quadras, reservas e o painel abrem com os últimos dados salvos no aparelho, com um aviso na tela.
- Criar, remarcar, cancelar e editar exigem conexão, porque as regras são confirmadas no servidor.
- Se a Open-Meteo estiver indisponível, o alerta de chuva é omitido e o app continua funcionando.

## Uso de IA

O desenvolvimento contou com apoio do assistente Claude (Anthropic) na codificação, nos testes e na documentação, conforme declarado no relatório técnico final (Seção 9.1 do Documento Norteador).
