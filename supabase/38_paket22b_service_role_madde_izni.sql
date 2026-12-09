-- Paket 22B: misafir-kart-api Edge Function'in service_role ile kart_alt_maddeleri guncelleyebilmesi
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kart_alt_maddeleri TO service_role;
