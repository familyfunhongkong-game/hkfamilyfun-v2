-- Staging schema parity with existing Production event_series_members; no Production changes.
CREATE TABLE public.event_series_members (
 event_id uuid PRIMARY KEY REFERENCES public.events(id) ON DELETE CASCADE,
 series_id uuid NOT NULL,
 sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order>=0)
);
CREATE INDEX event_series_members_series_idx ON public.event_series_members(series_id,sort_order);
ALTER TABLE public.event_series_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_series_members FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.event_series_members TO anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.event_series_members TO authenticated;
GRANT ALL ON public.event_series_members TO service_role;
CREATE POLICY "Admin manages approved series membership" ON public.event_series_members FOR ALL TO authenticated USING ((SELECT public.is_platform_admin())) WITH CHECK ((SELECT public.is_platform_admin()));
CREATE POLICY "Read series membership of public events" ON public.event_series_members FOR SELECT TO anon,authenticated USING (EXISTS (SELECT 1 FROM public.public_events_i18n e WHERE e.id=event_series_members.event_id));
INSERT INTO public.event_series_members(event_id,series_id,sort_order) VALUES ('7b7bf3c8-2fae-49cf-952f-bddecdc1372a'::uuid,'7b7bf3c8-2fae-49cf-952f-bddecdc1372a'::uuid,0),
('c6e0ae68-ffa0-4c33-ac19-84f43091b9be'::uuid,'7b7bf3c8-2fae-49cf-952f-bddecdc1372a'::uuid,1),
('885d57f0-44a9-448c-aea9-737619e4302c'::uuid,'885d57f0-44a9-448c-aea9-737619e4302c'::uuid,0),
('80548543-f597-498e-a484-ae5d69313a3c'::uuid,'885d57f0-44a9-448c-aea9-737619e4302c'::uuid,1),
('c4264fa8-7fe0-4189-a088-6448f689f0cb'::uuid,'c4264fa8-7fe0-4189-a088-6448f689f0cb'::uuid,0),
('d089551c-8871-44d0-aea5-f75b90b57521'::uuid,'c4264fa8-7fe0-4189-a088-6448f689f0cb'::uuid,1),
('1bb744e8-c6e1-40c5-913d-a9fd9a19ff61'::uuid,'c4264fa8-7fe0-4189-a088-6448f689f0cb'::uuid,2),
('d38b2ed6-fe3a-46fb-9c13-c7ccf64e412a'::uuid,'d38b2ed6-fe3a-46fb-9c13-c7ccf64e412a'::uuid,0),
('581bb912-ef4f-4984-a35e-e624869db922'::uuid,'d38b2ed6-fe3a-46fb-9c13-c7ccf64e412a'::uuid,1),
('4c9e904e-a31d-4cd1-9728-0b077141d331'::uuid,'d38b2ed6-fe3a-46fb-9c13-c7ccf64e412a'::uuid,2),
('ddfa5f8b-7895-403e-9d8e-aad0487663fd'::uuid,'ddfa5f8b-7895-403e-9d8e-aad0487663fd'::uuid,0),
('8335d32f-f176-4bd0-a61c-f311615661e6'::uuid,'ddfa5f8b-7895-403e-9d8e-aad0487663fd'::uuid,1),
('88f5f2b9-6707-42ae-8daf-fb4d894bc922'::uuid,'ddfa5f8b-7895-403e-9d8e-aad0487663fd'::uuid,2),
('490a06c5-b56f-455a-9da6-ff48c1feffab'::uuid,'ddfa5f8b-7895-403e-9d8e-aad0487663fd'::uuid,3),
('f2e718fc-695f-4014-901a-f57bcf7b6c01'::uuid,'f2e718fc-695f-4014-901a-f57bcf7b6c01'::uuid,0),
('b9ff09b5-8498-43b0-a7bc-602a9bc2ce2e'::uuid,'f2e718fc-695f-4014-901a-f57bcf7b6c01'::uuid,1),
('0c7f2c60-0ca5-42fb-9e42-a641080ee853'::uuid,'f2e718fc-695f-4014-901a-f57bcf7b6c01'::uuid,2),
('c06c4fc4-8713-4260-b669-8298fa4aa235'::uuid,'f2e718fc-695f-4014-901a-f57bcf7b6c01'::uuid,3),
('fa3bfeab-30af-42e2-874c-e43ef007e8d4'::uuid,'fa3bfeab-30af-42e2-874c-e43ef007e8d4'::uuid,0),
('0679e771-67e3-4104-878d-a85efcd4d47b'::uuid,'fa3bfeab-30af-42e2-874c-e43ef007e8d4'::uuid,1);