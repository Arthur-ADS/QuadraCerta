-- Dados de demonstração (opcional). Executar no SQL Editor DEPOIS de criar,
-- pelo app, a conta de gestor gestor@quadracerta.app (ver README).
insert into public.quadras
  (gestor_id, nome, modalidade, coberta, preco_hora, hora_abertura, hora_fechamento, endereco, latitude, longitude)
select u.id, q.nome, q.modalidade, q.coberta, q.preco, q.abre, q.fecha, q.endereco, q.lat, q.lon
from public.usuarios u
cross join (values
  ('Society Setor Bueno',   'SOCIETY',      false, 150.00, 8, 23, 'Rua T-55, Setor Bueno, Goiânia',        -16.7106, -49.2649),
  ('Arena Vila Nova',       'FUTSAL',       true,  110.00, 7, 23, 'Av. Independência, Vila Nova, Goiânia', -16.6762, -49.2425),
  ('Areia Marista',         'BEACH_TENNIS', false,  90.00, 6, 22, 'Rua 1128, Setor Marista, Goiânia',       -16.7004, -49.2585),
  ('Vôlei Jardim Goiás',    'VOLEI',        true,   80.00, 8, 22, 'Av. E, Jardim Goiás, Goiânia',           -16.7069, -49.2410)
) as q(nome, modalidade, coberta, preco, abre, fecha, endereco, lat, lon)
where u.email = 'gestor@quadracerta.app';
