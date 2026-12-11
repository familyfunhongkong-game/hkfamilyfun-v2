import assert from "node:assert/strict";
import {assertPrivateHostingEnv} from "./check-netlify-private-qa.mjs";
const safe={HKFF_NETLIFY_PRIVATE_QA:"true",NEXT_PUBLIC_SUPABASE_URL:"https://gwoiocllrgdwuxzibcuu.supabase.co",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture-public-key",NEXT_PUBLIC_PUBLIC_FIRST_RELEASE:"true",MAINTENANCE_MODE:"true",NEXT_PUBLIC_ENABLE_COMMUNITY:"false",NEXT_PUBLIC_ENABLE_MERCHANT:"false",COMMIT_REF:"a".repeat(40)};
assert.doesNotThrow(()=>assertPrivateHostingEnv(safe));
for(const overrides of [{HKFF_NETLIFY_PRIVATE_QA:""},{NEXT_PUBLIC_SUPABASE_URL:"https://uiyrbqqvgnfhfdhedmav.supabase.co"},{NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:""},{NEXT_PUBLIC_PUBLIC_FIRST_RELEASE:"false"},{MAINTENANCE_MODE:"false"},{NEXT_PUBLIC_ENABLE_COMMUNITY:"true"},{NEXT_PUBLIC_ENABLE_MERCHANT:"true"},{COMMIT_REF:"unknown"},{SUPABASE_SERVICE_ROLE_KEY:"fixture"},{RESEND_API_KEY:"fixture"},{CRON_SECRET:"fixture"}]) assert.throws(()=>assertPrivateHostingEnv({...safe,...overrides}));
console.log("PASS private hosting guard: valid fixture and 11 rejected configurations");
