import maxmind, { type CityResponse } from "maxmind";
import { isIP } from "node:net";
let geo: ReturnType<typeof maxmind.open<CityResponse>> | undefined;
export async function enrich(headers: Headers) {
  const agent = headers.get("user-agent") || "";
  const device = !agent
    ? "Unknown"
    : /iPad|Tablet|Android(?!.*Mobile)/i.test(agent)
      ? "Tablet"
      : /Mobile|iPhone/i.test(agent)
        ? "Mobile"
        : "Desktop";
  const browser = /Edg/.test(agent)
    ? "Edge"
    : /Firefox/.test(agent)
      ? "Firefox"
      : /Chrome/.test(agent)
        ? "Chrome"
        : /Safari/.test(agent)
          ? "Safari"
          : "Unknown";
  const ip = headers.get("x-real-ip") || "";
  let country = null,
    city = null;
  if (process.env.TRUST_PROXY === "true" && process.env.GEO_DB && isIP(ip)) {
    try {
      geo ??= maxmind.open<CityResponse>(process.env.GEO_DB);
      const location = (await geo).get(ip);
      country = location?.country?.iso_code || null;
      city = location?.city?.names.en || null;
    } catch {
      geo = undefined;
    }
  }
  return { device, browser, country, city };
}
