-- =====================================================================
-- Factures et virements de Yann Kerloch, déposés par Sarah le 12/12/2026.
--
-- Sa note n° 12 (05/12/2026) mêle 10 fiches de WFG 1 et 10 fiches du nouveau
-- site, facturées hors du site : reading_reports peut donc elle aussi
-- renvoyer à une ancienne facture. Une fiche payée ainsi n'a pas de facture
-- du site : etablir_facture refuse désormais toute fiche déjà payée, sinon
-- le lecteur pourrait la facturer une seconde fois.
--
-- NON cochées : la note n° 11 (14/04/2026, 300 €), sans virement retrouvé ;
-- le seul virement de 300 € (11/12/2026) suit la note n° 12 de six jours.
-- Le virement de 435 € du 21/12/2025 (29 fiches) n'a pas sa note.
-- Note n° 2 : « L'agence » est la fiche 21296 (KX228), par l'ordre et le sujet.
-- =====================================================================
begin;

alter table public.reading_reports
  add column if not exists ancienne_facture_id uuid
    references public.anciennes_factures_lecteurs(id) on delete set null;
create index if not exists reading_reports_ancienne_facture_idx
  on public.reading_reports (ancienne_facture_id);

create temporary table rangement (fichier_nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Facture YKerloc''h 2.pdf', 'facture', 2021, 5, '2021-05-25', '{20632,20631,20984,21296,21301,21310}'),
  ('Facture Wefilmgood 250213-7.pdf', 'facture', 2025, 2, '2025-02-13', '{23204,23336,23389,23294,23275,23417}'),
  ('Facture Wefilmgood 260414-11.xls.pdf', 'facture', 2026, 4, null, '{}'),
  ('Facture Wefilmgood 261205-12.xls.pdf', 'facture', 2026, 12, '2026-12-11', '{24419,24431,24538,24654,24669,24579,24596,24569,24593,24595}'),
  ('Virt YKerloc''h Mai 21.pdf', 'virement', 2021, 5, null, '{}'),
  ('virt YKerloc''h fev25.pdf', 'virement', 2025, 2, null, '{}'),
  ('virt YKerloc''h dec25_PDF.pdf', 'virement', 2025, 12, null, '{}'),
  ('I_AvisDOperation_PDF.pdf', 'virement', 2026, 12, null, '{}');

update public.anciennes_factures_lecteurs a
set lecteur = 'Yann Kerloch', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = '687ab20d-62c0-493c-bf99-e179ec527e3f'
from rangement r
where normalize(a.fichier_nom, NFC) = r.fichier_nom and a.lecteur is null;

update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r
join public.anciennes_factures_lecteurs a
  on normalize(a.fichier_nom, NFC) = r.fichier_nom and a.lecteur = 'Yann Kerloch'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 4485
  and l.invoice_id is null and l.payee_le is null;

update public.reading_reports r
set payment_status = 'payee', paid_at = '2026-12-11', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.fichier_nom = 'Facture Wefilmgood 261205-12.xls.pdf'
  and r.reader_id = '687ab20d-62c0-493c-bf99-e179ec527e3f'
  and r.invoice_id is null and r.payment_status = 'due'
  and r.id in (
    '0159dc2c-a0bc-43b0-a2ca-d85224c4eeb0', '377350c7-7b54-4b92-8a9d-872293b895dc',
    '09e4a7ae-5ddc-4c2c-b6be-064840b0dc92', '55e2e1d8-ff07-4302-949f-8549570376e1',
    '8c0e7ca6-0600-4a86-b462-8c1561462d6f', 'ef4f6ffa-5f54-46ab-8bf9-931122cf3eb2',
    'e9089efb-f378-439f-aa78-3e87c7dc8b8e', '9e4a814f-7076-466b-a191-e3cddcfb2695',
    '084d5c74-f694-400f-9d99-8c31e340ceae', '5d435e38-2a94-47b4-b336-f026c7773037');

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
    and r.payment_status = 'due'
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
      and l.payee_le is null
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
    and r.payment_status = 'due'
    and r.invoice_id is null;

  if ancien_numero is not null then
    update public.legacy_reading_reports l
    set invoice_id = nouvelle
    where l.legacy_review_id = any(p_anciennes)
      and l.reader_legacy_id = ancien_numero
      and l.facturable_le is not null
      and l.payee_le is null
      and l.invoice_id is null;
  end if;

  return nouvelle;
end;
$$;

revoke all on function public.etablir_facture(uuid[], integer[]) from public, anon;
grant execute on function public.etablir_facture(uuid[], integer[]) to authenticated;

notify pgrst, 'reload schema';

commit;
