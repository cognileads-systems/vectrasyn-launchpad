/** Public identity of the VectraSyn site. Apex domain is primary; www redirects to it. */
export const SITE_URL = "https://vectrasyn.com";

export const CAL_URL = "https://cal.com/vectrasyn/consultation";
export const FACEBOOK_URL = "https://www.facebook.com/vectrasyn";
export const INSTAGRAM_URL = "https://www.instagram.com/vectrasyngroup";
// LinkedIn is intentionally absent until the real URL exists.
/** WhatsApp chat link (e.g. https://wa.me/971...). Leave empty until a real number exists. */
export const WHATSAPP_URL = "";

/** Absolute URL for a site path, e.g. abs("/pricing") -> https://vectrasyn.com/pricing */
export function abs(path: string): string {
  return path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}
