-- Testes das regras de negócio e das políticas RLS no banco.
-- Uso local: ver supabase/tests/README.md
\set ON_ERROR_STOP on
\o /dev/null
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Registra o resultado de cada caso de teste
create temp table resultado (caso text, esperado text, obtido text);
grant all on resultado to authenticated;

create or replace function pg_temp.esperar_erro(p_caso text, p_sql text, p_prefixo text)
returns void language plpgsql as $$
begin
  execute p_sql;
  insert into resultado values (p_caso, p_prefixo, 'SEM ERRO');
exception when others then
  insert into resultado values (p_caso, p_prefixo, split_part(sqlerrm, ':', 1));
end;
$$;

create or replace function pg_temp.esperar_ok(p_caso text, p_sql text)
returns void language plpgsql as $$
begin
  execute p_sql;
  insert into resultado values (p_caso, 'OK', 'OK');
exception when others then
  insert into resultado values (p_caso, 'OK', sqlerrm);
end;
$$;

-- Usuários (o trigger cria os registros em public.usuarios)
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'gestor@teste.com',  '{"nome":"Marcos Gestor","perfil":"GESTOR"}'),
  ('00000000-0000-0000-0000-00000000000b', 'jogador@teste.com', '{"nome":"Rafael Jogador","perfil":"JOGADOR"}'),
  ('00000000-0000-0000-0000-00000000000c', 'outro@teste.com',   '{"nome":"Camila Jogadora","perfil":"JOGADOR"}');

set role authenticated;

-- ---------------- Gestor ----------------
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.esperar_ok('Gestor cadastra quadra',
  $q$insert into quadras (id, gestor_id, nome, modalidade, coberta, preco_hora, hora_abertura, hora_fechamento, endereco)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000a',
             'Society Setor Bueno', 'SOCIETY', false, 120, 8, 23, 'Rua T-55, Setor Bueno')$q$);
select pg_temp.esperar_erro('Validação: hora de abertura >= fechamento',
  $q$insert into quadras (gestor_id, nome, modalidade, preco_hora, hora_abertura, hora_fechamento, endereco)
     values ('00000000-0000-0000-0000-00000000000a', 'Quadra X', 'FUTSAL', 80, 22, 10, 'Rua Teste 1')$q$,
  'new row for relation "quadras" violates check constraint "quadras_horario_valido"');

-- ---------------- Jogador ----------------
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.esperar_erro('RLS: jogador não cadastra quadra',
  $q$insert into quadras (gestor_id, nome, modalidade, preco_hora, hora_abertura, hora_fechamento, endereco)
     values ('00000000-0000-0000-0000-00000000000b', 'Quadra Pirata', 'FUTSAL', 80, 8, 22, 'Rua Teste 2')$q$,
  'new row violates row-level security policy for table "quadras"');

select pg_temp.esperar_ok('Jogador reserva 20h–22h daqui a 3 dias (valor calculado no servidor)',
  $q$insert into reservas (id, quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111',
             '00000000-0000-0000-0000-00000000000b', current_date + 3, 20, 22, 1)$q$);
insert into resultado select 'RN4: valor_total = 120 × 2', '240.00', valor_total::text
  from reservas where id = '22222222-2222-2222-2222-222222222222';

select pg_temp.esperar_erro('RN4: horário fora do funcionamento',
  $q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000b', current_date + 3, 6, 7, 1)$q$, 'RN4');
select pg_temp.esperar_erro('RN4: duração de 3 horas',
  $q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000b', current_date + 3, 9, 12, 1)$q$,
  'new row for relation "reservas" violates check constraint "reservas_duracao_valida"');
select pg_temp.esperar_erro('RN5: reserva no passado',
  $q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000b', current_date - 1, 10, 11, 1)$q$, 'RN5');
select pg_temp.esperar_erro('RN5: mais de 30 dias de antecedência',
  $q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000b', current_date + 31, 10, 11, 1)$q$, 'RN5');
select pg_temp.esperar_erro('RLS: jogador não reserva em nome de outro',
  $q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000c', current_date + 3, 10, 11, 1)$q$,
  'new row violates row-level security policy for table "reservas"');

-- ---------------- Outro jogador: conflito ----------------
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.esperar_erro('RN1: sobreposição 21h–22h com 20h–22h',
  $q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000c', current_date + 3, 21, 22, 1)$q$,
  'conflicting key value violates exclusion constraint "reservas_sem_sobreposicao"');
select pg_temp.esperar_ok('RN1: horário adjacente 22h–23h é permitido',
  $q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000c', current_date + 3, 22, 23, 1)$q$);
insert into resultado select 'RLS: jogador só vê as próprias reservas', '1', count(*)::text from reservas;
insert into resultado select 'Agenda: horarios_ocupados mostra os 2 intervalos', '2', count(*)::text
  from horarios_ocupados('11111111-1111-1111-1111-111111111111', current_date + 3);

-- ---------------- RN3: limite semanal ----------------
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
-- Escolhe uma semana inteira no futuro para não depender do dia de hoje
create temp table semana as select (date_trunc('week', current_date + 14))::date as seg;
grant select on semana to authenticated;
select pg_temp.esperar_ok('RN3: 1ª reserva da semana',
  format($q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000b', %L, 10, 11, 1)$q$, (select seg from semana)));
select pg_temp.esperar_ok('RN3: 2ª reserva da semana',
  format($q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000b', %L, 10, 11, 1)$q$, (select seg + 2 from semana)));
select pg_temp.esperar_ok('RN3: 3ª reserva da semana',
  format($q$insert into reservas (id, quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000b', %L, 10, 11, 1)$q$, (select seg + 6 from semana)));
select pg_temp.esperar_erro('RN3: 4ª reserva da semana é recusada',
  format($q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000b', %L, 14, 15, 1)$q$, (select seg + 4 from semana)), 'RN3');
select pg_temp.esperar_ok('RN3: remarcar dentro da mesma semana não conta a si mesma',
  format($q$update reservas set data = %L, hora_inicio = 15, hora_fim = 16
     where id = '33333333-3333-3333-3333-333333333333'$q$, (select seg + 5 from semana)));
select pg_temp.esperar_ok('Cancelar libera vaga na semana',
  $q$update reservas set status = 'CANCELADA' where id = '33333333-3333-3333-3333-333333333333'$q$);
select pg_temp.esperar_ok('RN3: após cancelar, nova reserva é aceita',
  format($q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000b', %L, 14, 15, 1)$q$, (select seg + 4 from semana)));
select pg_temp.esperar_erro('Reserva cancelada não pode ser reativada',
  $q$update reservas set status = 'ATIVA' where id = '33333333-3333-3333-3333-333333333333'$q$, 'RESERVA_INATIVA');
select pg_temp.esperar_ok('Jogador remove do histórico reserva cancelada',
  $q$delete from reservas where id = '33333333-3333-3333-3333-333333333333'$q$);

-- ---------------- RN2: antecedência de cancelamento ----------------
reset role;
-- Reserva que começa em menos de 2 horas (inserida sem trigger, como se tivesse sido feita antes)
alter table reservas disable trigger trg_validar_reserva;
insert into reservas (id, quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
select '44444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111',
       '00000000-0000-0000-0000-00000000000b',
       (now() at time zone 'America/Sao_Paulo' + interval '1 hour')::date,
       extract(hour from now() at time zone 'America/Sao_Paulo' + interval '1 hour')::smallint,
       least(extract(hour from now() at time zone 'America/Sao_Paulo' + interval '1 hour')::int + 1, 24)::smallint,
       120;
alter table reservas enable trigger trg_validar_reserva;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.esperar_erro('RN2: jogador não cancela a menos de 2 h',
  $q$update reservas set status = 'CANCELADA' where id = '44444444-4444-4444-4444-444444444444'$q$, 'RN2');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.esperar_ok('RN2: gestor cancela a qualquer momento',
  $q$update reservas set status = 'CANCELADA' where id = '44444444-4444-4444-4444-444444444444'$q$);
select pg_temp.esperar_erro('Gestor não remarca reserva de jogador',
  $q$update reservas set hora_inicio = 8, hora_fim = 9 where id = '22222222-2222-2222-2222-222222222222'$q$, 'PERMISSAO');
insert into resultado select 'RLS: gestor vê nomes de quem reservou', '3', count(*)::text from usuarios;

-- ---------------- RN6: exclusão de quadra ----------------
select pg_temp.esperar_erro('RN6: não exclui quadra com reservas futuras',
  $q$delete from quadras where id = '11111111-1111-1111-1111-111111111111'$q$, 'RN6');
select pg_temp.esperar_ok('RN6: desativar a quadra',
  $q$update quadras set ativa = false where id = '11111111-1111-1111-1111-111111111111'$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.esperar_erro('RN6: quadra desativada não aceita reservas',
  $q$insert into reservas (quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total)
     values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000c', current_date + 5, 10, 11, 1)$q$, 'RN6');
update quadras set preco_hora = 1 where id = '11111111-1111-1111-1111-111111111111';

reset role;
insert into resultado select 'RLS: jogador não altera quadra de outro (preço mantido)', '120.00', preco_hora::text
  from quadras where id = '11111111-1111-1111-1111-111111111111';
\o
\pset footer off
select caso, esperado, obtido,
       case when esperado = obtido then 'PASSOU' else 'FALHOU' end as situacao
from resultado;
select count(*) filter (where esperado = obtido) as passou,
       count(*) filter (where esperado <> obtido) as falhou
from resultado;
