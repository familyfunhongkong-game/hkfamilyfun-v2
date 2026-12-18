-- Assign 13 deployed AI photographic illustrations to 15 verified event revisions.
-- All illustrations carry baked-in AI / not an event photo labels. No changes to factual event fields.
do $$
declare old_qual text; old_count int; changed int; pins text;
begin
 perform set_config('lock_timeout','3s',true);
 lock table public.events in share row exclusive mode;
 select qual into strict old_qual from pg_policies where schemaname='public' and tablename='events' and policyname='Public first verified revision gate';
 execute 'select count(*) from public.events where '||old_qual into old_count;
 if old_count<>15 then raise exception 'Expected 15 previously verified current revisions'; end if;
 execute format('with fixes(id,cover) as (values %s) select count(*) from public.events e where exists(select 1 from fixes f where e.id=f.id) and (%s)',$map$('90ff0d1e-f7e2-4197-a301-8524e42c7ecf'::uuid,'/images/ai-event-covers/creative-chinese-characters.webp'),
('ca8e532b-7442-4e37-9116-794baef0f572'::uuid,'/images/ai-event-covers/cambrian-party.webp'),
('6ab5086b-2022-4cbe-8d8e-fc1c2c84baf5'::uuid,'/images/ai-event-covers/conversing-colours.webp'),
('2702e06b-c403-46df-bf88-aea768adb7f0'::uuid,'/images/ai-event-covers/black-kites.webp'),
('7b7bf3c8-2fae-49cf-952f-bddecdc1372a'::uuid,'/images/ai-event-covers/everyday-wonders.webp'),
('c6e0ae68-ffa0-4c33-ac19-84f43091b9be'::uuid,'/images/ai-event-covers/everyday-wonders.webp'),
('0679e771-67e3-4104-878d-a85efcd4d47b'::uuid,'/images/ai-event-covers/unusual-drawing.webp'),
('fa3bfeab-30af-42e2-874c-e43ef007e8d4'::uuid,'/images/ai-event-covers/unusual-drawing.webp'),
('ad406d59-4dcf-494f-95f0-734dd083f82d'::uuid,'/images/ai-event-covers/sea-turtle.webp'),
('c491e4b3-d4a0-4b77-902e-e64c13f57217'::uuid,'/images/ai-event-covers/mini-figures.webp'),
('adb477ef-ef26-424f-b9ed-27501f21a89b'::uuid,'/images/ai-event-covers/nature-palette.webp'),
('24136f67-4efc-41bc-a23c-6dccf6e7ba7c'::uuid,'/images/ai-event-covers/marine-biodiversity.webp'),
('87ae9446-1d49-473a-ba64-4cd9df6c5833'::uuid,'/images/ai-event-covers/ink-bamboo.webp'),
('f2f484bf-3b1e-455e-b624-8b9a9b0daf69'::uuid,'/images/ai-event-covers/prehistoric-life.webp'),
('3d0a8009-dd4e-4bb3-ba7e-475edaa70487'::uuid,'/images/ai-event-covers/library-storytime.webp')$map$,old_qual) into old_count;
 if old_count<>15 then raise exception 'Existing event revision precondition failed'; end if;
 with fixes(id,cover) as (values ('90ff0d1e-f7e2-4197-a301-8524e42c7ecf'::uuid,'/images/ai-event-covers/creative-chinese-characters.webp'),
('ca8e532b-7442-4e37-9116-794baef0f572'::uuid,'/images/ai-event-covers/cambrian-party.webp'),
('6ab5086b-2022-4cbe-8d8e-fc1c2c84baf5'::uuid,'/images/ai-event-covers/conversing-colours.webp'),
('2702e06b-c403-46df-bf88-aea768adb7f0'::uuid,'/images/ai-event-covers/black-kites.webp'),
('7b7bf3c8-2fae-49cf-952f-bddecdc1372a'::uuid,'/images/ai-event-covers/everyday-wonders.webp'),
('c6e0ae68-ffa0-4c33-ac19-84f43091b9be'::uuid,'/images/ai-event-covers/everyday-wonders.webp'),
('0679e771-67e3-4104-878d-a85efcd4d47b'::uuid,'/images/ai-event-covers/unusual-drawing.webp'),
('fa3bfeab-30af-42e2-874c-e43ef007e8d4'::uuid,'/images/ai-event-covers/unusual-drawing.webp'),
('ad406d59-4dcf-494f-95f0-734dd083f82d'::uuid,'/images/ai-event-covers/sea-turtle.webp'),
('c491e4b3-d4a0-4b77-902e-e64c13f57217'::uuid,'/images/ai-event-covers/mini-figures.webp'),
('adb477ef-ef26-424f-b9ed-27501f21a89b'::uuid,'/images/ai-event-covers/nature-palette.webp'),
('24136f67-4efc-41bc-a23c-6dccf6e7ba7c'::uuid,'/images/ai-event-covers/marine-biodiversity.webp'),
('87ae9446-1d49-473a-ba64-4cd9df6c5833'::uuid,'/images/ai-event-covers/ink-bamboo.webp'),
('f2f484bf-3b1e-455e-b624-8b9a9b0daf69'::uuid,'/images/ai-event-covers/prehistoric-life.webp'),
('3d0a8009-dd4e-4bb3-ba7e-475edaa70487'::uuid,'/images/ai-event-covers/library-storytime.webp')), updated as (
 update public.events e set cover_image_url=f.cover from fixes f where e.id=f.id and e.updated_at='2026-12-06 22:00:48.518223+00'::timestamptz and e.cover_image_url='/images/verified-event-placeholder.svg' returning e.id,e.updated_at,e.cover_image_url
 ) select count(*),string_agg(format('(id=%L::uuid and updated_at=%L::timestamptz and cover_image_url=%L)',id,updated_at,cover_image_url),' or ' order by id) into changed,pins from updated;
 if changed<>15 then raise exception 'Expected 15 updated revisions'; end if;
 execute 'alter policy "Public first verified revision gate" on public.events using (status=''published'' and start_date is not null and (end_date is null or end_date>=timezone(''Asia/Hong_Kong'',now())::date) and not coalesce(hidden_pending_confirmation,false) and coalesce(cardinality(gallery_image_urls),0)=0 and ('||pins||'))';
end $$;
