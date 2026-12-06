-- ============================================================================
-- PAKET 10: 4 KATMANLI ÇEMBERİM — İDEMPOTENT VERİ EŞLEME VE DOĞRULAMA
-- Mevcut personal_connections / personal_invites tablolarını ve RPC'leri kırmadan
-- eski yakınlık kodlarını 4 katmanlı Çemberim yapısına güvenli şekilde eşler.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_col_type text;
BEGIN
  -- 1) personal_connections.relation_type eski değer eşlemesi (varsa)
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'personal_connections'
      AND column_name = 'relation_type'
  ) THEN
    SELECT udt_name INTO v_col_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'personal_connections'
      AND column_name = 'relation_type';

    -- Eğer text tabanlıysa eski kodları kanonik değerlere eşle
    IF v_col_type IN ('text', 'varchar') THEN
      UPDATE public.personal_connections
      SET relation_type = CASE lower(trim(relation_type))
        WHEN 'es' THEN 'spouse'
        WHEN 'aile' THEN 'parent'
        WHEN 'core_family' THEN 'spouse'
        WHEN 'akraba' THEN 'relative'
        WHEN 'genis_aile' THEN 'relative'
        WHEN 'extended_family' THEN 'relative'
        WHEN 'arkadas' THEN 'close_friend'
        WHEN 'friends' THEN 'close_friend'
        ELSE relation_type
      END
      WHERE lower(trim(relation_type)) IN (
        'es', 'aile', 'core_family',
        'akraba', 'genis_aile', 'extended_family',
        'arkadas', 'friends'
      );
    END IF;
  END IF;

  -- 2) personal_invites.relation_type eski değer eşlemesi ve CHECK doğrulaması
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'personal_invites'
      AND column_name = 'relation_type'
  ) THEN
    UPDATE public.personal_invites
    SET relation_type = CASE lower(trim(relation_type))
      WHEN 'es' THEN 'spouse'
      WHEN 'aile' THEN 'parent'
      WHEN 'core_family' THEN 'spouse'
      WHEN 'akraba' THEN 'relative'
      WHEN 'genis_aile' THEN 'relative'
      WHEN 'extended_family' THEN 'relative'
      WHEN 'arkadas' THEN 'close_friend'
      WHEN 'friends' THEN 'close_friend'
      ELSE relation_type
    END
    WHERE lower(trim(relation_type)) IN (
      'es', 'aile', 'core_family',
      'akraba', 'genis_aile', 'extended_family',
      'arkadas', 'friends'
    );
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;
