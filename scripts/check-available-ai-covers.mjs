import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { AVAILABLE_AI_COVERS } from "../lib/events/available-ai-covers.ts";

const names = await readdir("public/images/ai-event-covers");
const actual = names.filter(name => /^[a-z0-9-]+\\.webp$/.test(name))
  .map(name => "/images/ai-event-covers/" + name).sort();
assert.deepEqual([...AVAILABLE_AI_COVERS].sort(), actual,
  "Owned cover allowlist must match real image files. Add actual WebP before publishing.");
console.log("PASS", actual.length, "local image assets backed by files");
