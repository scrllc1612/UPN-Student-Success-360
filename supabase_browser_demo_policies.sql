-- UPN Student Success 360
-- Políticas necesarias para esta versión frontend-only.
--
-- La app conserva el login demo local: admin / upn360.
-- Ese login NO genera una sesión de Supabase Auth, por eso todas las
-- llamadas del navegador usan el rol "anon" asociado a la Publishable Key.
--
-- Ejecuta este archivo después de supabase_schema.sql para que el panel
-- pueda leer, editar, eliminar, importar y consultar indicadores.
--
-- Nota de seguridad: esto es adecuado para una demo o prototipo cerrado.
-- Para producción, conviene reemplazar el login demo por Supabase Auth y
-- volver a políticas restringidas por usuario/rol institucional.

grant select, insert, update, delete on public.students to anon;
grant select, insert, update, delete on public.student_journey_events to anon;
grant select, insert, update, delete on public.student_alert_statuses to anon;
grant select, insert, update, delete on public.simulation_scenarios to anon;
grant select, insert, update, delete on public.app_preferences to anon;

grant select on public.app_students to anon;
grant select on public.app_alert_status to anon;
grant select on public.app_scenarios to anon;
grant select on public.v_student_alerts to anon;

drop policy if exists "anon can read students" on public.students;
create policy "anon can read students"
on public.students
for select
to anon
using (true);

drop policy if exists "anon can update students" on public.students;
create policy "anon can update students"
on public.students
for update
to anon
using (true)
with check (true);

drop policy if exists "anon can delete students" on public.students;
create policy "anon can delete students"
on public.students
for delete
to anon
using (true);

drop policy if exists "anon can read journey" on public.student_journey_events;
create policy "anon can read journey"
on public.student_journey_events
for select
to anon
using (true);

drop policy if exists "anon can update journey" on public.student_journey_events;
create policy "anon can update journey"
on public.student_journey_events
for update
to anon
using (true)
with check (true);

drop policy if exists "anon can delete journey" on public.student_journey_events;
create policy "anon can delete journey"
on public.student_journey_events
for delete
to anon
using (true);

drop policy if exists "anon can read alert statuses" on public.student_alert_statuses;
create policy "anon can read alert statuses"
on public.student_alert_statuses
for select
to anon
using (true);

drop policy if exists "anon can insert alert statuses" on public.student_alert_statuses;
create policy "anon can insert alert statuses"
on public.student_alert_statuses
for insert
to anon
with check (true);

drop policy if exists "anon can update alert statuses" on public.student_alert_statuses;
create policy "anon can update alert statuses"
on public.student_alert_statuses
for update
to anon
using (true)
with check (true);

drop policy if exists "anon can delete alert statuses" on public.student_alert_statuses;
create policy "anon can delete alert statuses"
on public.student_alert_statuses
for delete
to anon
using (true);

drop policy if exists "anon can read scenarios" on public.simulation_scenarios;
create policy "anon can read scenarios"
on public.simulation_scenarios
for select
to anon
using (true);

drop policy if exists "anon can insert scenarios" on public.simulation_scenarios;
create policy "anon can insert scenarios"
on public.simulation_scenarios
for insert
to anon
with check (true);

drop policy if exists "anon can update scenarios" on public.simulation_scenarios;
create policy "anon can update scenarios"
on public.simulation_scenarios
for update
to anon
using (true)
with check (true);

drop policy if exists "anon can delete scenarios" on public.simulation_scenarios;
create policy "anon can delete scenarios"
on public.simulation_scenarios
for delete
to anon
using (true);

drop policy if exists "anon can read app preferences" on public.app_preferences;
create policy "anon can read app preferences"
on public.app_preferences
for select
to anon
using (true);

drop policy if exists "anon can insert app preferences" on public.app_preferences;
create policy "anon can insert app preferences"
on public.app_preferences
for insert
to anon
with check (true);

drop policy if exists "anon can update app preferences" on public.app_preferences;
create policy "anon can update app preferences"
on public.app_preferences
for update
to anon
using (true)
with check (true);

drop policy if exists "anon can delete app preferences" on public.app_preferences;
create policy "anon can delete app preferences"
on public.app_preferences
for delete
to anon
using (true);
