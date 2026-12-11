-- =====================================================================
-- Des fiches de WFG 1 à facturer sur WFG 2.
--
-- Les fiches reprises de l'ancien site étaient tenues pour réglées : un
-- simple mémo. Or certaines ne l'ont jamais été (Philippe Gourgeon,
-- 8 fiches de 2025-2026 — Sarah, 11/12/2026). L'administration « débloque »
-- une ancienne fiche en posant facturable_le ; le lecteur la coche alors
-- avec ses fiches du nouveau site, sur la même facture.
--
-- Rien ne change pour les autres anciennes fiches : sans facturable_le,
-- elles restent un mémo, impossibles à facturer.
-- =====================================================================

alter table public.legacy_reading_reports
  add column if not exists facturable_le timestamptz,
  add column if not exists invoice_id uuid references public.reader_invoices(id),
  add column if not exists payee_le timestamptz;

create index if not exists legacy_reading_reports_invoice_idx
  on public.legacy_reading_reports (invoice_id);

drop function if exists public.etablir_facture(uuid[]);

/**
 * Établit une facture pour les fiches choisies : celles du nouveau site
 * (p_reports) et les anciennes débloquées (p_anciennes).
 *
 * Ne retient que les fiches du lecteur qui appelle, validées (ou
 * débloquées) et non encore facturées : une fiche déjà réglée ne peut pas
 * être rejouée, même en forçant la requête.
 */
create or replace function public.etablir_facture(
  p_reports uuid[],
  p_anciennes integer[] default '{}'
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  nouvelle uuid;
  retenues integer;
  anciennes_retenues integer := 0;
  ancien_numero integer;
  tarif integer;
begin
  select count(*) into retenues
  from public.reading_reports r
  where r.id = any(p_reports)
    and r.reader_id = auth.uid()
    and r.status = 'validee_admin'
    and r.invoice_id is null;

  select p.legacy_user_id into ancien_numero
  from public.profiles p
  where p.id = auth.uid();

  if ancien_numero is not null then
    select count(*) into anciennes_retenues
    from public.legacy_reading_reports l
    where l.legacy_review_id = any(p_anciennes)
      and l.reader_legacy_id = ancien_numero
      and l.facturable_le is not null
      and l.invoice_id is null;
  end if;

  if retenues + anciennes_retenues = 0 then
    return null;
  end if;

  select coalesce(rp.tarif_cents, 1500) into tarif
  from public.reader_profiles rp
  where rp.profile_id = auth.uid();

  insert into public.reader_invoices (reader_id, numero, tarif_cents)
  values (
    auth.uid(),
    to_char(now(), 'YYYY') || '-' || lpad(nextval('reader_invoice_seq')::text, 4, '0'),
    coalesce(tarif, 1500)
  )
  returning id into nouvelle;

  update public.reading_reports r
  set invoice_id = nouvelle
  where r.id = any(p_reports)
    and r.reader_id = auth.uid()
    and r.status = 'validee_admin'
    and r.invoice_id is null;

  if ancien_numero is not null then
    update public.legacy_reading_reports l
    set invoice_id = nouvelle
    where l.legacy_review_id = any(p_anciennes)
      and l.reader_legacy_id = ancien_numero
      and l.facturable_le is not null
      and l.invoice_id is null;
  end if;

  return nouvelle;
end;
$$;

revoke all on function public.etablir_facture(uuid[], integer[]) from public, anon;
grant execute on function public.etablir_facture(uuid[], integer[]) to authenticated;

notify pgrst, 'reload schema';
