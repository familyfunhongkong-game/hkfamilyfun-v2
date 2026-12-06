import type { MetadataRoute } from "next";
import { publicFirstRelease } from "@/lib/public-first-release";

export default function robots(): MetadataRoute.Robots {
  if (publicFirstRelease) {
    return {rules:[{userAgent:"*",allow:["/$","/events","/featured/","/today$","/calendar$","/about$","/contact$","/privacy$","/cookies$","/terms$","/data-deletion$","/merchant-terms$","/disclaimer$","/images/verified-event-placeholder.svg"],disallow:"/"}],sitemap:"https://www.hkfamilyfun.com/sitemap.xml",host:"https://www.hkfamilyfun.com"};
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
