import type { MetadataRoute } from "next";
import { publicFirstRelease } from "@/lib/public-first-release";

export default function robots(): MetadataRoute.Robots {
  // Preview deployments are for private acceptance, not discovery.
  if (process.env.VERCEL_ENV === "preview") {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  if (publicFirstRelease) {
    return {rules:[{userAgent:"*",allow:["/$","/events","/featured/","/today$","/calendar$","/about$","/contact$","/privacy$","/cookies$","/terms$","/data-deletion$","/merchant-terms$","/disclaimer$","/images/verified-event-placeholder.svg","/images/ai-event-covers/","/_next/static/","/_next/image"],disallow:"/"}],sitemap:"https://www.hkfamilyfun.com/sitemap.xml",host:"https://www.hkfamilyfun.com"};
  }
  if (process.env.MAINTENANCE_MODE === "true") {
    return {
      rules: [
        {
          userAgent: "*",
          allow: ["/privacy$", "/terms$", "/data-deletion$", "/cookies$", "/merchant-terms$", "/disclaimer$"],
          disallow: "/",
        },
      ],
      host: "https://www.hkfamilyfun.com",
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin/",
          "/merchant/dashboard",
          "/merchant/events/",
          "/api/",
        ],
      },
    ],
    sitemap: "https://www.hkfamilyfun.com/sitemap.xml",
    host: "https://www.hkfamilyfun.com",
  };
}
