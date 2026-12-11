// Netlify private QA only. Never copy production secrets to this project.
import { pathToFileURL } from "node:url";
export function assertPrivateHostingEnv(env) {
  if (env.HKFF_NETLIFY_PRIVATE_QA !== "true") throw new Error("Private QA opt-in required");
  if (env.NEXT_PUBLIC_SUPABASE_URL !== "https://gwoiocllrgdwuxzibcuu.supabase.co") throw new Error("Staging Supabase only");
  if (!(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) throw new Error("Missing staging public key");
  if (env.NEXT_PUBLIC_PUBLIC_FIRST_RELEASE !== "true" || env.MAINTENANCE_MODE !== "true") throw new Error("Public-first QA flags required");
  if (env.NEXT_PUBLIC_ENABLE_COMMUNITY !== "false" || env.NEXT_PUBLIC_ENABLE_MERCHANT !== "false") throw new Error("Commercial feature flags must remain disabled");
  if (!/^[a-f0-9]{40}$/i.test(env.COMMIT_REF || "")) throw new Error("Exact Git commit required");
  for (const key of ["SUPABASE_SERVICE_ROLE_KEY","SUPABASE_SECRET_KEY","RESEND_API_KEY","OPENAI_API_KEY","GOOGLE_CLIENT_SECRET","GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY","GOOGLE_TOKEN_ENCRYPTION_KEY","APPROVAL_ACTION_SECRET","CRON_SECRET"]) {
    if (env[key]) throw new Error("Privileged credential not permitted in private catalogue QA: "+key);
  }
}
if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href){
  assertPrivateHostingEnv(process.env);
  console.log("PASS private hosting configuration; staging only");
}
