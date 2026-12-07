CREATE FUNCTION public.hkff_require_non_placeholder_cover() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
BEGIN
 IF NEW.status='published' THEN
   IF TG_OP='UPDATE' THEN
     IF OLD.status IS NOT DISTINCT FROM NEW.status AND OLD.cover_image_url IS NOT DISTINCT FROM NEW.cover_image_url THEN RETURN NEW; END IF;
   END IF;
   IF NOT coalesce(NEW.cover_image_url=btrim(NEW.cover_image_url) AND NEW.cover_image_url !~* '(placeholder|fallback|generic)' AND (NEW.cover_image_url ~ '^https://[^/[:space:]]+/[^[:space:]]+' OR NEW.cover_image_url ~ '^/images/ai-event-covers/[a-z0-9-]+[.]webp$'),false) THEN
     RAISE EXCEPTION USING ERRCODE='23514', MESSAGE='HKFF_IMAGE_REQUIRED: published events require a non-placeholder cover image';
   END IF;
 END IF;
 RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.hkff_require_non_placeholder_cover() FROM PUBLIC;
CREATE TRIGGER hkff_require_non_placeholder_cover_trigger BEFORE INSERT OR UPDATE OF status,cover_image_url ON public.events FOR EACH ROW EXECUTE FUNCTION public.hkff_require_non_placeholder_cover();
