-- QuadraCerta — esquema do banco no Supabase (PostgreSQL)
-- Executar uma única vez no SQL Editor do projeto Supabase.
-- As regras de negócio são validadas no app (feedback imediato) e aqui
-- (integridade), de modo que um cliente adulterado não consegue burlá-las.

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type perfil_usuario as enum ('JOGADOR', 'GESTOR');
create type status_reserva as enum ('ATIVA', 'CANCELADA', 'CONCLUIDA');

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table public.usuarios (
  id        uuid primary key references auth.users (id) on delete cascade,
  nome      text not null check (char_length(trim(nome)) between 2 and 80),
  email     text not null unique,
  perfil    perfil_usuario not null,
  criado_em timestamptz not null default now()
);

create table public.quadras (
  id              uuid primary key default gen_random_uuid(),
  gestor_id       uuid not null references public.usuarios (id) on delete cascade,
  nome            text not null check (char_length(trim(nome)) between 3 and 60),
  modalidade      text not null check (modalidade in
                    ('FUTSAL', 'SOCIETY', 'VOLEI', 'BEACH_TENNIS', 'TENIS', 'BASQUETE')),
  coberta         boolean not null default false,
  preco_hora      numeric(8, 2) not null check (preco_hora > 0),
  hora_abertura   smallint not null check (hora_abertura between 0 and 23),
  hora_fechamento smallint not null check (hora_fechamento between 1 and 24),
  endereco        text not null check (char_length(trim(endereco)) between 5 and 120),
  latitude        double precision check (latitude between -90 and 90),
  longitude       double precision check (longitude between -180 and 180),
  ativa           boolean not null default true,
  atualizado_em   timestamptz not null default now(),
  constraint quadras_horario_valido check (hora_abertura < hora_fechamento)
);

create table public.reservas (
  id            uuid primary key default gen_random_uuid(),
  quadra_id     uuid not null references public.quadras (id) on delete cascade,
  jogador_id    uuid not null references public.usuarios (id) on delete cascade,
  data          date not null,
  hora_inicio   smallint not null check (hora_inicio between 0 and 23),
  hora_fim      smallint not null check (hora_fim between 1 and 24),
  valor_total   numeric(8, 2) not null check (valor_total > 0),
  status        status_reserva not null default 'ATIVA',
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  -- RN4: duração de 1 ou 2 horas
  constraint reservas_duracao_valida check (hora_fim - hora_inicio between 1 and 2),
  -- RN1: nenhuma reserva ativa pode se sobrepor a outra na mesma quadra e data
  constraint reservas_sem_sobreposicao exclude using gist (
    quadra_id with =,
    data with =,
    int4range(hora_inicio::int, hora_fim::int) with &&
  ) where (status = 'ATIVA')
);

create index reservas_jogador_data_idx on public.reservas (jogador_id, data);
create index quadras_gestor_idx on public.quadras (gestor_id);

-- ---------------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------------
create or replace function public.perfil_atual()
returns perfil_usuario
language sql stable security definer set search_path = public
as $$
  select perfil from public.usuarios where id = auth.uid();
$$;

-- Início da reserva no fuso de Goiânia/Brasília
create or replace function public.inicio_reserva(p_data date, p_hora smallint)
returns timestamptz
language sql immutable
as $$
  select (p_data + p_hora * interval '1 hour') at time zone 'America/Sao_Paulo';
$$;

-- Cria o registro em public.usuarios quando alguém se cadastra no Auth.
create or replace function public.criar_usuario_apos_cadastro()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.usuarios (id, nome, email, perfil)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', 'Usuário'),
    new.email,
    coalesce((new.raw_user_meta_data ->> 'perfil')::perfil_usuario, 'JOGADOR')
  );
  return new;
end;
$$;

create trigger trg_criar_usuario_apos_cadastro
after insert on auth.users
for each row execute function public.criar_usuario_apos_cadastro();

-- ---------------------------------------------------------------------------
-- Regras de negócio das reservas (RN2 a RN5)
-- As mensagens começam com o código da regra; o app usa esse prefixo
-- para exibir a mensagem correta ao usuário.
-- ---------------------------------------------------------------------------
create or replace function public.validar_reserva()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_quadra         public.quadras;
  v_eh_gestor      boolean;
  v_mudou_horario  boolean;
  v_ativas_semana  int;
  v_hoje           date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  select * into v_quadra from public.quadras where id = new.quadra_id;
  if not found then
    raise exception 'QUADRA_INEXISTENTE: a quadra informada não existe.';
  end if;

  v_eh_gestor := (v_quadra.gestor_id = auth.uid());

  if tg_op = 'UPDATE' then
    if old.status <> 'ATIVA' then
      raise exception 'RESERVA_INATIVA: apenas reservas ativas podem ser alteradas.';
    end if;

    -- Cancelamento (RN2): o gestor pode cancelar a qualquer momento
    if new.status = 'CANCELADA' then
      if not v_eh_gestor
         and public.inicio_reserva(old.data, old.hora_inicio) - now() < interval '2 hours' then
        raise exception 'RN2: o cancelamento só é permitido até 2 horas antes do início.';
      end if;
      new.atualizado_em := now();
      return new;
    end if;

    if new.status <> 'ATIVA' then
      raise exception 'STATUS_INVALIDO: transição de status não permitida.';
    end if;

    if v_eh_gestor and auth.uid() <> old.jogador_id then
      raise exception 'PERMISSAO: o gestor só pode cancelar reservas.';
    end if;

    if new.jogador_id <> old.jogador_id then
      raise exception 'PERMISSAO: não é permitido transferir a reserva.';
    end if;
  end if;

  v_mudou_horario := tg_op = 'INSERT'
    or (new.quadra_id, new.data, new.hora_inicio, new.hora_fim)
       is distinct from (old.quadra_id, old.data, old.hora_inicio, old.hora_fim);

  if not v_mudou_horario then
    new.atualizado_em := now();
    return new;
  end if;

  -- Remarcação segue o mesmo prazo do cancelamento (RN2)
  if tg_op = 'UPDATE'
     and public.inicio_reserva(old.data, old.hora_inicio) - now() < interval '2 hours' then
    raise exception 'RN2: a remarcação só é permitida até 2 horas antes do início.';
  end if;

  -- RN6: quadra desativada não aceita novas reservas
  if not v_quadra.ativa then
    raise exception 'RN6: esta quadra está desativada e não aceita reservas.';
  end if;

  -- RN4: dentro do horário de funcionamento
  if new.hora_inicio < v_quadra.hora_abertura or new.hora_fim > v_quadra.hora_fechamento then
    raise exception 'RN4: o horário escolhido está fora do funcionamento da quadra.';
  end if;

  -- RN5: nem no passado, nem com mais de 30 dias de antecedência
  if public.inicio_reserva(new.data, new.hora_inicio) <= now() then
    raise exception 'RN5: não é possível reservar um horário que já passou.';
  end if;
  if new.data > v_hoje + 30 then
    raise exception 'RN5: reservas podem ser feitas com no máximo 30 dias de antecedência.';
  end if;

  -- RN3: no máximo 3 reservas ativas por semana (segunda a domingo)
  select count(*) into v_ativas_semana
  from public.reservas r
  where r.jogador_id = new.jogador_id
    and r.status = 'ATIVA'
    and r.id <> new.id
    and date_trunc('week', r.data) = date_trunc('week', new.data);

  if v_ativas_semana >= 3 then
    raise exception 'RN3: limite de 3 reservas ativas na semana atingido.';
  end if;

  -- RN4: valor gravado na criação/remarcação = preço/hora × duração
  new.valor_total := v_quadra.preco_hora * (new.hora_fim - new.hora_inicio);
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger trg_validar_reserva
before insert or update on public.reservas
for each row execute function public.validar_reserva();

-- RN6: quadra com reservas ativas futuras não pode ser excluída
create or replace function public.impedir_exclusao_quadra()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (
    select 1 from public.reservas r
    where r.quadra_id = old.id
      and r.status = 'ATIVA'
      and public.inicio_reserva(r.data, r.hora_inicio) > now()
  ) then
    raise exception 'RN6: a quadra possui reservas futuras; desative-a em vez de excluir.';
  end if;
  return old;
end;
$$;

create trigger trg_impedir_exclusao_quadra
before delete on public.quadras
for each row execute function public.impedir_exclusao_quadra();

create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger trg_quadras_atualizado_em
before update on public.quadras
for each row execute function public.tocar_atualizado_em();

-- Horários ocupados de uma quadra em uma data, sem expor quem reservou.
create or replace function public.horarios_ocupados(p_quadra_id uuid, p_data date)
returns table (hora_inicio smallint, hora_fim smallint)
language sql stable security definer set search_path = public
as $$
  select r.hora_inicio, r.hora_fim
  from public.reservas r
  where r.quadra_id = p_quadra_id
    and r.data = p_data
    and r.status = 'ATIVA'
  order by r.hora_inicio;
$$;

-- ---------------------------------------------------------------------------
-- Segurança em nível de linha (RLS) por perfil
-- ---------------------------------------------------------------------------
alter table public.usuarios enable row level security;
alter table public.quadras  enable row level security;
alter table public.reservas enable row level security;

-- Usuários: cada um vê o próprio registro; o gestor vê o nome de quem
-- reservou suas quadras.
create policy usuarios_select on public.usuarios for select to authenticated
using (
  id = auth.uid()
  or exists (
    select 1 from public.reservas r
    join public.quadras q on q.id = r.quadra_id
    where r.jogador_id = usuarios.id and q.gestor_id = auth.uid()
  )
);

-- Quadras: qualquer usuário autenticado consulta; só o gestor dono altera.
create policy quadras_select on public.quadras for select to authenticated
using (true);

create policy quadras_insert on public.quadras for insert to authenticated
with check (gestor_id = auth.uid() and public.perfil_atual() = 'GESTOR');

create policy quadras_update on public.quadras for update to authenticated
using (gestor_id = auth.uid())
with check (gestor_id = auth.uid());

create policy quadras_delete on public.quadras for delete to authenticated
using (gestor_id = auth.uid());

-- Reservas: o jogador vê as suas; o gestor vê as das suas quadras.
create policy reservas_select on public.reservas for select to authenticated
using (
  jogador_id = auth.uid()
  or exists (select 1 from public.quadras q
             where q.id = reservas.quadra_id and q.gestor_id = auth.uid())
);

create policy reservas_insert on public.reservas for insert to authenticated
with check (jogador_id = auth.uid() and public.perfil_atual() = 'JOGADOR');

create policy reservas_update on public.reservas for update to authenticated
using (
  jogador_id = auth.uid()
  or exists (select 1 from public.quadras q
             where q.id = reservas.quadra_id and q.gestor_id = auth.uid())
)
with check (
  jogador_id = auth.uid()
  or exists (select 1 from public.quadras q
             where q.id = reservas.quadra_id and q.gestor_id = auth.uid())
);

-- O jogador pode remover do histórico reservas que não estão ativas.
create policy reservas_delete on public.reservas for delete to authenticated
using (jogador_id = auth.uid() and status <> 'ATIVA');

-- ---------------------------------------------------------------------------
-- Permissões de acesso pela API (Data API)
-- Projetos Supabase criados a partir de 30/05/2026 não liberam as tabelas
-- automaticamente: sem estes GRANTs a API responde 42501 (permission denied).
-- Os GRANTs só abrem a porta; quem decide quais linhas cada um acessa é a RLS.
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select on public.usuarios to authenticated;
grant select, insert, update, delete on public.quadras to authenticated;
grant select, insert, update, delete on public.reservas to authenticated;
grant execute on function public.perfil_atual() to authenticated;
grant execute on function public.inicio_reserva(date, smallint) to authenticated;
grant execute on function public.horarios_ocupados(uuid, date) to authenticated;
