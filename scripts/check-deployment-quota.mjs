import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const config=JSON.parse(await readFile(new URL("../vercel.json",import.meta.url),"utf8"));
assert.equal(config.git?.deploymentEnabled,false,"Automatic Git deployments must remain disabled; use an exact reviewed batch release.");
console.log("PASS automatic Git deployment suppression");
