-- Rappel avant la fin de l'adhésion (10/12/2026, Sarah : « Oui, ajoute-le »).
-- L'adhésion ne se renouvelle pas toute seule (HelloAsso : 12 échéances au
-- plus) ; un email prévient l'adhérent 15 jours avant la fin. Cette date
-- évite de l'envoyer deux fois.
alter table public.memberships
  add column if not exists rappel_fin_envoye_le timestamptz;
