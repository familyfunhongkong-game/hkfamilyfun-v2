DO $$
DECLARE old_qual text; new_clauses text; n int;
BEGIN
  -- Only refresh the 15 already approved exact revisions; no new activity is admitted.
  SELECT qual INTO STRICT old_qual FROM pg_policies WHERE schemaname='public' AND tablename='events' AND policyname='Public first verified revision gate';
  WITH changed AS (
    UPDATE public.events e SET mtr_station = CASE
      WHEN e.id IN ('c491e4b3-d4a0-4b77-902e-e64c13f57217','90ff0d1e-f7e2-4197-a301-8524e42c7ecf','87ae9446-1d49-473a-ba64-4cd9df6c5833','6ab5086b-2022-4cbe-8d8e-fc1c2c84baf5') THEN '尖沙咀站 E 出口／尖東站 J 出口'
      WHEN e.id IN ('ad406d59-4dcf-494f-95f0-734dd083f82d','24136f67-4efc-41bc-a23c-6dccf6e7ba7c','ca8e532b-7442-4e37-9116-794baef0f572','f2f484bf-3b1e-455e-b624-8b9a9b0daf69','adb477ef-ef26-424f-b9ed-27501f21a89b','2702e06b-c403-46df-bf88-aea768adb7f0') THEN '尖東站 P2 出口'
      WHEN e.id IN ('7b7bf3c8-2fae-49cf-952f-bddecdc1372a','c6e0ae68-ffa0-4c33-ac19-84f43091b9be','fa3bfeab-30af-42e2-874c-e43ef007e8d4','0679e771-67e3-4104-878d-a85efcd4d47b') THEN '九龍站 C1／D1 出口；柯士甸站 B4／B5 出口'
      WHEN e.id='3d0a8009-dd4e-4bb3-ba7e-475edaa70487' THEN '紅磡站 D1 出口'
    END
    WHERE e.updated_at='2026-12-06 22:38:33.52311+00'::timestamptz
      AND e.status='published' AND NOT coalesce(e.hidden_pending_confirmation,false)
      AND e.cover_image_url LIKE '/images/ai-event-covers/%' AND coalesce(cardinality(e.gallery_image_urls),0)=0
      AND (e.end_date IS NULL OR e.end_date>=timezone('Asia/Hong_Kong',now())::date)
      AND nullif(btrim(e.mtr_station),'') IS NULL
      AND e.id IN ('c491e4b3-d4a0-4b77-902e-e64c13f57217','90ff0d1e-f7e2-4197-a301-8524e42c7ecf','87ae9446-1d49-473a-ba64-4cd9df6c5833','6ab5086b-2022-4cbe-8d8e-fc1c2c84baf5','ad406d59-4dcf-494f-95f0-734dd083f82d','24136f67-4efc-41bc-a23c-6dccf6e7ba7c','ca8e532b-7442-4e37-9116-794baef0f572','f2f484bf-3b1e-455e-b624-8b9a9b0daf69','adb477ef-ef26-424f-b9ed-27501f21a89b','2702e06b-c403-46df-bf88-aea768adb7f0','7b7bf3c8-2fae-49cf-952f-bddecdc1372a','c6e0ae68-ffa0-4c33-ac19-84f43091b9be','fa3bfeab-30af-42e2-874c-e43ef007e8d4','0679e771-67e3-4104-878d-a85efcd4d47b','3d0a8009-dd4e-4bb3-ba7e-475edaa70487')
    RETURNING id,updated_at,cover_image_url,mtr_station
  )
  SELECT count(*),string_agg(format('(id=%L::uuid AND updated_at=%L::timestamptz AND cover_image_url=%L AND mtr_station=%L)',id,updated_at,cover_image_url,mtr_station),' OR ') INTO n,new_clauses FROM changed;
  IF n<>15 THEN RAISE EXCEPTION 'Expected 15 unchanged approved revisions; got %',n; END IF;
  EXECUTE format('ALTER POLICY %I ON public.events USING ((%s) OR (status=''published'' AND start_date IS NOT NULL AND (end_date IS NULL OR end_date>=timezone(''Asia/Hong_Kong'',now())::date) AND NOT coalesce(hidden_pending_confirmation,false) AND coalesce(cardinality(gallery_image_urls),0)=0 AND (%s)))','Public first verified revision gate',old_qual,new_clauses);
END $$;
