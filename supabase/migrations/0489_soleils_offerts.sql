-- Des soleils offerts par l'administration (22/12/2026, Sarah : « J'aimerai
-- lui offrir un pack 20 soleils », pour Iñaki Lartigue, première adhésion au
-- mois). Un pack offert est une ligne de soleils_achats à 0 €, payée, dont
-- le moyen de paiement est « admin » — comme les adhésions offertes de
-- memberships. Un achat HelloAsso garde un prix au-dessus de zéro.
alter table public.soleils_achats drop constraint if exists soleils_achats_amount_cents_check;
alter table public.soleils_achats add constraint soleils_achats_amount_cents_check
  check (amount_cents > 0 or (amount_cents = 0 and payment_provider = 'admin'));

insert into public.soleils_achats (profile_id, nombre, amount_cents, adherent, status, payment_provider, paid_at)
select 'd39420e8-2b1c-48f8-8105-3cd55ec41a0a', 20, 0, true, 'payee', 'admin', now()
where not exists (select 1 from public.soleils_achats
                   where profile_id = 'd39420e8-2b1c-48f8-8105-3cd55ec41a0a' and payment_provider = 'admin');
