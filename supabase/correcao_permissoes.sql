-- Correção para projetos em que o schema.sql já foi executado sem os GRANTs.
-- Executar uma vez no SQL Editor do Supabase.
grant usage on schema public to authenticated;
grant select on public.usuarios to authenticated;
grant select, insert, update, delete on public.quadras to authenticated;
grant select, insert, update, delete on public.reservas to authenticated;
grant execute on function public.perfil_atual() to authenticated;
grant execute on function public.inicio_reserva(date, smallint) to authenticated;
grant execute on function public.horarios_ocupados(uuid, date) to authenticated;
