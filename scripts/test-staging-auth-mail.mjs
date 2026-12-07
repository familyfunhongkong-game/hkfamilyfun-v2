import assert from "node:assert/strict";
import {createClient} from "@supabase/supabase-js";
import {randomUUID} from "node:crypto";
const url="https://gwoiocllrgdwuxzibcuu.supabase.co";
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,url);
const email="peytogp+hkff-auth-qa-20261207-"+String(process.env.GITHUB_RUN_ID)+"@gmail.com";
const c=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const admin=createClient(url,process.env.HKFF_STAGING_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
let id;
try{
 const sign=await c.auth.signUp({email,password:"Qa9!"+randomUUID(),options:{data:{account_type:"member",display_name:"Private HKFF QA"},emailRedirectTo:"https://hkfamilyfun-staging.vercel.app/member/account"}});
 if(sign.error)throw Error("Auth confirmation send failed: "+sign.error.message);
 id=sign.data.user?.id;assert.ok(id);assert.ok(!sign.data.session,"Email confirmation must be required");
 console.log("PASS real signup confirmation requested; recipient "+email);
 const confirmed=await admin.auth.admin.updateUserById(id,{email_confirm:true});if(confirmed.error)throw Error("Confirm test-only user failed");
 const reset=await c.auth.resetPasswordForEmail(email,{redirectTo:"https://hkfamilyfun-staging.vercel.app/member/account?mode=reset"});
 if(reset.error)throw Error("Auth recovery send failed: "+reset.error.message);
 console.log("PASS real recovery email requested; verify delivered sender/subject in authorized mailbox");
}finally{
 if(id){const d=await admin.auth.admin.deleteUser(id);if(d.error)throw Error("Test user cleanup failed: "+d.error.message);console.log("PASS temporary account deleted; test links intentionally unusable");}
}
