import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync("components/events/PublicCoverGate.tsx","utf8");
assert.match(source, /if\(detail && isCoverCandidate\(src\)\)/,
  "Verified detail should render independently of image decoding");
assert.match(source, /const failed=result\?\.src===src&&!result\.ok/);
assert.match(source, /\{children\}/, "Actual content must be rendered");
assert.match(source, /Details and the organizer link remain available/);
assert.match(source, /if\(!detail\)return failed \? null/, "List cards remain cover gated");
assert.match(source, /if\(!isCoverCandidate\(src\)\|\|result\?\.src!==src\|\|!result\.ok\)/,
  "Invalid or unreviewed cover sources must remain gated");
console.log("PASS verified event details survive failed cover; list card gate remains strict");
