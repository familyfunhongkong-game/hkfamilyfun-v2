type Provider = "google" | "facebook";
type ProviderSettings = { external?: Partial<Record<Provider, boolean>> };
type Availability = "enabled" | "disabled" | "unavailable";

/**
 * Public Supabase Auth settings describe which providers are available.
 * Query the live configuration before OAuth to avoid sending visitors to a
 * raw GoTrue error when a provider hasn't been enabled.
 *
 * This check doesn't replace OAuth end-to-end verification, especially when
 * a provider has been toggled on without its client ID and secret.
 */
export async function socialSignInAvailability(provider: Provider): Promise<Availability> {
  if (provider === "facebook" && process.env.NEXT_PUBLIC_FACEBOOK_LOGIN_LIVE !== "true") return "disabled";
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) return "unavailable";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(base + "/auth/v1/settings", {
      headers: { apikey: key },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) return "unavailable";
    const settings = (await response.json()) as ProviderSettings;
    const enabled = settings.external?.[provider];
    if (enabled === true) return "enabled";
    if (enabled === false) return "disabled";
  } catch {
    // Keep email available on timeouts and malformed settings.
  } finally {
    clearTimeout(timer);
  }
  return "unavailable";
}

export async function googleSignInAvailability(): Promise<Availability> {
  return socialSignInAvailability("google");
}
