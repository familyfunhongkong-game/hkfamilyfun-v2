-- Fix the 15 already verified event titles, retaining the exact revision allowlist and original media.
-- Official TC: HKMoA, HK Science Museum, M+. SC: editorial script conversion.
do $$
declare old_qual text; old_count int; changed int; pins text;
begin
 perform set_config('lock_timeout','3s',true);
 lock table public.events in share row exclusive mode;
 select qual into strict old_qual from pg_policies where schemaname='public' and tablename='events' and policyname='Public first verified revision gate';
 execute 'select count(*) from public.events where '||old_qual into old_count;
 if old_count<>15 then raise exception 'Expected 15 verified current revisions, got %',old_count; end if;
 execute format('with fixes(id,old_tc,tc,sc,en) as (values %s) select count(*) from public.events e where exists (select 1 from fixes f where e.id=f.id and e.title_tc=f.old_tc) and (%s)',$map$('90ff0d1e-f7e2-4197-a301-8524e42c7ecf'::uuid,'By the People 2: Creative Chinese Characters','字由人二──漢字創意集','字由人二──汉字创意集','By the People 2: Creative Chinese Characters'),
('ca8e532b-7442-4e37-9116-794baef0f572'::uuid,'Cambrian Party','怪誕寒武紀','怪诞寒武纪','Cambrian Party'),
('6ab5086b-2022-4cbe-8d8e-fc1c2c84baf5'::uuid,'Conversing Colours','物色對話','物色对话','Conversing Colours'),
('2702e06b-c403-46df-bf88-aea768adb7f0'::uuid,'Flying with Black Kites','翱翔天際：與麻鷹飛','翱翔天际：与麻鹰飞','Flying with Black Kites'),
('7b7bf3c8-2fae-49cf-952f-bddecdc1372a'::uuid,'M+｜親子隨玩現場：日常的奇妙時刻','M+｜親子隨玩現場：日常的奇妙時刻','M+｜亲子随玩现场：日常的奇妙时刻','M+ | Family Drop-in: Story Time with Everyday Wonders'),
('c6e0ae68-ffa0-4c33-ac19-84f43091b9be'::uuid,'M+｜親子隨玩現場：日常的奇妙時刻','M+｜親子隨玩現場：日常的奇妙時刻','M+｜亲子随玩现场：日常的奇妙时刻','M+ | Family Drop-in: Story Time with Everyday Wonders'),
('0679e771-67e3-4104-878d-a85efcd4d47b'::uuid,'M+｜親子隨玩現場：畫畫不尋常','M+｜親子隨玩現場：畫畫不尋常','M+｜亲子随玩现场：画画不寻常','M+ | Family Drop-in: Unusual Drawing'),
('fa3bfeab-30af-42e2-874c-e43ef007e8d4'::uuid,'M+｜親子隨玩現場：畫畫不尋常','M+｜親子隨玩現場：畫畫不尋常','M+｜亲子随玩现场：画画不寻常','M+ | Family Drop-in: Unusual Drawing'),
('ad406d59-4dcf-494f-95f0-734dd083f82d'::uuid,'Meet the Sea Turtle: A Health Check','「龜」根究柢：海龜的健康檢查','「龟」根究柢：海龟的健康检查','Meet the Sea Turtle: A Health Check'),
('c491e4b3-d4a0-4b77-902e-e64c13f57217'::uuid,'Mini-figures in Paintings (Phase II)','畫中小人物（第二期）','画中小人物（第二期）','Mini-figures in Paintings (Phase II)'),
('adb477ef-ef26-424f-b9ed-27501f21a89b'::uuid,'Nature Palette','自然調色盤','自然调色盘','Nature Palette'),
('24136f67-4efc-41bc-a23c-6dccf6e7ba7c'::uuid,'Ocean Under the Lens: Unlocking the Secret of Tiny Giants and Marine Biodiversity','海洋放大鏡：解密微小巨人與生物多樣性的關係','海洋放大镜：解密微小巨人与生物多样性的关系','Ocean Under the Lens: Unlocking the Secret of Tiny Giants and Marine Biodiversity'),
('87ae9446-1d49-473a-ba64-4cd9df6c5833'::uuid,'On Ink and Bamboo: The Hua-e Jiaohui Lou Donation','竹墨之間──華萼交輝樓藏品捐贈展','竹墨之间──华萼交辉楼藏品捐赠展','On Ink and Bamboo: The Hua-e Jiaohui Lou Donation'),
('f2f484bf-3b1e-455e-b624-8b9a9b0daf69'::uuid,'Tracing Prehistoric Life','溯古尋龍','溯古寻龙','Tracing Prehistoric Life'),
('3d0a8009-dd4e-4bb3-ba7e-475edaa70487'::uuid,'兒童故事時間（粵語）｜尖沙咀公共圖書館（12月19日）','兒童故事時間（粵語）｜尖沙咀公共圖書館（12月19日）','儿童故事时间（粤语）｜尖沙咀公共图书馆（12月19日）','Storytelling for Children (Cantonese) – Tsim Sha Tsui Library, Dec 19')$map$,old_qual) into old_count;
 if old_count<>15 then raise exception 'Title or revision precondition failed'; end if;
 with fixes(id,old_tc,tc,sc,en) as (values ('90ff0d1e-f7e2-4197-a301-8524e42c7ecf'::uuid,'By the People 2: Creative Chinese Characters','字由人二──漢字創意集','字由人二──汉字创意集','By the People 2: Creative Chinese Characters'),
('ca8e532b-7442-4e37-9116-794baef0f572'::uuid,'Cambrian Party','怪誕寒武紀','怪诞寒武纪','Cambrian Party'),
('6ab5086b-2022-4cbe-8d8e-fc1c2c84baf5'::uuid,'Conversing Colours','物色對話','物色对话','Conversing Colours'),
('2702e06b-c403-46df-bf88-aea768adb7f0'::uuid,'Flying with Black Kites','翱翔天際：與麻鷹飛','翱翔天际：与麻鹰飞','Flying with Black Kites'),
('7b7bf3c8-2fae-49cf-952f-bddecdc1372a'::uuid,'M+｜親子隨玩現場：日常的奇妙時刻','M+｜親子隨玩現場：日常的奇妙時刻','M+｜亲子随玩现场：日常的奇妙时刻','M+ | Family Drop-in: Story Time with Everyday Wonders'),
('c6e0ae68-ffa0-4c33-ac19-84f43091b9be'::uuid,'M+｜親子隨玩現場：日常的奇妙時刻','M+｜親子隨玩現場：日常的奇妙時刻','M+｜亲子随玩现场：日常的奇妙时刻','M+ | Family Drop-in: Story Time with Everyday Wonders'),
('0679e771-67e3-4104-878d-a85efcd4d47b'::uuid,'M+｜親子隨玩現場：畫畫不尋常','M+｜親子隨玩現場：畫畫不尋常','M+｜亲子随玩现场：画画不寻常','M+ | Family Drop-in: Unusual Drawing'),
('fa3bfeab-30af-42e2-874c-e43ef007e8d4'::uuid,'M+｜親子隨玩現場：畫畫不尋常','M+｜親子隨玩現場：畫畫不尋常','M+｜亲子随玩现场：画画不寻常','M+ | Family Drop-in: Unusual Drawing'),
('ad406d59-4dcf-494f-95f0-734dd083f82d'::uuid,'Meet the Sea Turtle: A Health Check','「龜」根究柢：海龜的健康檢查','「龟」根究柢：海龟的健康检查','Meet the Sea Turtle: A Health Check'),
('c491e4b3-d4a0-4b77-902e-e64c13f57217'::uuid,'Mini-figures in Paintings (Phase II)','畫中小人物（第二期）','画中小人物（第二期）','Mini-figures in Paintings (Phase II)'),
('adb477ef-ef26-424f-b9ed-27501f21a89b'::uuid,'Nature Palette','自然調色盤','自然调色盘','Nature Palette'),
('24136f67-4efc-41bc-a23c-6dccf6e7ba7c'::uuid,'Ocean Under the Lens: Unlocking the Secret of Tiny Giants and Marine Biodiversity','海洋放大鏡：解密微小巨人與生物多樣性的關係','海洋放大镜：解密微小巨人与生物多样性的关系','Ocean Under the Lens: Unlocking the Secret of Tiny Giants and Marine Biodiversity'),
('87ae9446-1d49-473a-ba64-4cd9df6c5833'::uuid,'On Ink and Bamboo: The Hua-e Jiaohui Lou Donation','竹墨之間──華萼交輝樓藏品捐贈展','竹墨之间──华萼交辉楼藏品捐赠展','On Ink and Bamboo: The Hua-e Jiaohui Lou Donation'),
('f2f484bf-3b1e-455e-b624-8b9a9b0daf69'::uuid,'Tracing Prehistoric Life','溯古尋龍','溯古寻龙','Tracing Prehistoric Life'),
('3d0a8009-dd4e-4bb3-ba7e-475edaa70487'::uuid,'兒童故事時間（粵語）｜尖沙咀公共圖書館（12月19日）','兒童故事時間（粵語）｜尖沙咀公共圖書館（12月19日）','儿童故事时间（粤语）｜尖沙咀公共图书馆（12月19日）','Storytelling for Children (Cantonese) – Tsim Sha Tsui Library, Dec 19')), updated as (
 update public.events e set title=f.tc,title_tc=f.tc,title_sc=f.sc,title_en=f.en from fixes f where e.id=f.id and e.title_tc=f.old_tc returning e.id,e.updated_at
 ) select count(*),string_agg(format('(id=%L::uuid and updated_at=%L::timestamptz)',id,updated_at),' or ' order by id) into changed,pins from updated;
 if changed<>15 then raise exception 'Expected 15 updated revisions'; end if;
 execute 'alter policy "Public first verified revision gate" on public.events using (status=''published'' and start_date is not null and (end_date is null or end_date>=timezone(''Asia/Hong_Kong'',now())::date) and not coalesce(hidden_pending_confirmation,false) and cover_image_url=''/images/verified-event-placeholder.svg'' and coalesce(cardinality(gallery_image_urls),0)=0 and ('||pins||'))';
end $$;
