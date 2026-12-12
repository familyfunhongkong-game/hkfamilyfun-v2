import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";

const path = "app/merchant/events/[id]/edit/page.tsx";
const source = await readFile(path, "utf8");
const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let handler;
function visit(node) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === "fillFromPromotionalCopy") handler = node;
  ts.forEachChild(node, visit);
}
visit(ast);
assert.ok(handler, "Promotional copy handler must exist");
const compiled = ts.transpileModule(handler.getText(ast), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const fields = { title_tc: "未命名活動草稿", title_en: "", venue_name: "", address: "", start_date: "", end_date: "", official_url: "", registration_url: "", booking_url: "", price_label: "", price_display_mode: "unknown", min_price: "", max_price: "", original_price: "", offer_price: "" };
function run(copy, current = {}, editable = true) {
  const form = { ...fields, ...current, description_tc: copy };
  let updated = form;
  let message = "";
  vm.runInNewContext(compiled + "\nfillFromPromotionalCopy();", {
    form, editable, URL,
    setForm: (fn) => { updated = fn(updated); },
    setMessage: (value) => { message = value; },
  }, { timeout: 1000 });
  assert.equal(updated.description_tc, copy, "Original copy must remain unchanged");
  return { ...updated, message };
}

const copy = [
  "🎄🏖️ 聖誕免費入場！",
  "",
  "活動名稱：CANTO-mas on the Beach",
  "Event title: CANTO-mas on the Beach",
  "地點：愉景灣大白灣沙灘",
  "開始日期：2026-12-19",
  "結束日期：2026-12-20",
  "https://example.com/event",
].join("\r\n");
const result = run(copy);
assert.equal(result.title_tc, "CANTO-mas on the Beach");
assert.equal(result.title_en, "CANTO-mas on the Beach");
assert.equal(result.venue_name, "愉景灣大白灣沙灘");
assert.equal(result.start_date, "2026-12-19");
assert.equal(result.end_date, "2026-12-20");
assert.equal(run(copy, { title_tc: "人工標題", venue_name: "人工地點" }).title_tc, "人工標題");
assert.equal(run(copy, { venue_name: "人工地點" }).venue_name, "人工地點");
assert.equal(run("開始日期：2026-02-30").start_date, "");
assert.equal(run("開始日期：2026-12-20\n結束日期：2026-12-19").start_date, "");
assert.equal(run("結束日期：2026-12-19", { start_date: "2026-12-20" }).end_date, "");
assert.equal(run("開始日期：12月19日").start_date, "");
assert.equal(run(copy, {}, false).title_tc, fields.title_tc);
const hostile = run("constructor: unsafe\n__proto__: unsafe\ntoString: unsafe");
assert.equal(hostile.title_tc, fields.title_tc);
assert.equal(Object.hasOwn(hostile, "constructor"), false);
assert.equal(Object.hasOwn(hostile, "__proto__"), false);
assert.equal(run("免費入場，部分活動HK$80").start_date, "");
const richerCopy = [
  "🎄🏖️ 聖誕免費入場！",
  "活動日期：2026年12月19日至20日",
  "地點：愉景灣大白灣沙灘",
  "收費：免費入場；部分活動 HK$80",
  "官方網站：https://example.com/zh-hk/event",
  "報名連結：https://example.com/registration",
  "購票連結：https://example.com/tickets",
].join("\n");
const richer = run(richerCopy);
assert.equal(richer.start_date, "2026-12-19");
assert.equal(richer.end_date, "2026-12-20");
assert.equal(richer.price_label, "免費入場；部分活動 HK$80");
assert.equal(richer.price_display_mode, "unknown");
assert.equal(richer.official_url, "https://example.com/zh-hk/event");
assert.equal(richer.registration_url, "https://example.com/registration");
assert.equal(richer.booking_url, "https://example.com/tickets");
assert.equal(run(richerCopy, { price_display_mode: "fixed", price_label: "HK$50" }).price_label, "HK$50");
assert.equal(run(richerCopy, { official_url: "https://example.org" }).official_url, "https://example.org");
assert.equal(run("日期：2026-12-19 至 2026-12-20").end_date, "2026-12-20");
assert.equal(run("日期：2026年12月31日至2027年1月2日").end_date, "2027-01-02");
assert.equal(run("日期：2026年2月29日至3月1日").start_date, "");
assert.equal(run("日期：12月19日至20日").start_date, "");
assert.equal(run("活動日期：2026年12月19日至20日\n開始日期：2026-12-18").start_date, "");
assert.equal(run("官方網址：javascript:alert(1)").official_url, "");
assert.equal(run("官方網址：https://user:pass@example.com/").official_url, "");
assert.equal(run("官方網址：https://example.com/a\n官方網址：https://example.com/b").official_url, "");
assert.equal(run("收費：免費\n收費：HK$80").price_label, "");

assert.ok(source.includes('id="merchant-promotional-copy"'));
assert.ok(source.includes('updateField("description_tc", event.target.value)'));
assert.ok(source.includes("description_tc: form.description_tc"));
const preview = await readFile("app/merchant/events/[id]/preview/page.tsx", "utf8");
assert.ok(preview.includes("whitespace-pre-wrap"), "Preview must preserve line breaks");

// Exercise the actual save handler with a slow database response and a second
// edit made while the first save is in flight. No database or network access.
let saveHandler;
function visitSave(node) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === "saveEvent") saveHandler = node;
  ts.forEachChild(node, visitSave);
}
visitSave(ast);
assert.ok(saveHandler);
const saveCode = ts.transpileModule(saveHandler.getText(ast), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const firstForm = { ...fields, description_tc: "\n🎄 Original copy\n\n" };
const newerForm = { ...firstForm, description_tc: firstForm.description_tc + "New line\n" };
let currentForm = firstForm;
let resolveSave;
const delayedSave = new Promise((resolve) => { resolveSave = resolve; });
const ref = { current: false };
const saved = { current: "" };
const failed = { current: "" };
let writeCount = 0;
const save = vm.runInNewContext(saveCode + "\nsaveEvent;", {
  eventId: "synthetic-test",
  eventRecord: { status: "draft" },
  isAdmin: false,
  merchantCanEdit: () => true,
  submitMissing: [],
  form: firstForm,
  saveInFlightRef: ref,
  lastSerializedFormRef: saved,
  failedSerializedFormRef: failed,
  setSaving: () => {},
  setMessage: () => {},
  setAutosaveState: () => {},
  setEventRecord: () => {},
  setLastSavedAt: () => {},
  buildPayload: () => firstForm,
  updateEventWithSchemaFallback: () => { writeCount++; return delayedSave; },
  formFromEvent: (event) => event,
  setForm: (fn) => { currentForm = fn(currentForm); },
}, { timeout: 1000 });
const pending = save(undefined, true);
currentForm = newerForm;
assert.equal(await save(undefined, true), false, "Concurrent save must be blocked");
resolveSave({ data: firstForm, errorMessage: "" });
assert.equal(await pending, true);
assert.equal(writeCount, 1);
assert.equal(currentForm.description_tc, newerForm.description_tc, "Slow save must preserve newer edit");
assert.equal(saved.current, JSON.stringify(firstForm));
assert.equal(ref.current, false, "Save lock must release");
for (const language of ["tc", "sc", "en"]) {
  assert.ok(source.includes("description_" + language + ": toInputValue(event.description_" + language + ")"),
    "Reopening a draft must not trim the original description");
}
assert.ok(source.includes("if (!data) return { data: null, errorMessage:"), "Zero-row update must fail");
assert.ok(source.includes('["description_tc", "description_sc", "description_en", "status"].includes(missingColumn)'),
  "Schema fallback must never silently discard promotional content or approval state");


let previewHandler;
function visitPreview(node) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === "openSavedPreview") previewHandler = node;
  ts.forEachChild(node, visitPreview);
}
visitPreview(ast);
assert.ok(previewHandler, "Save-before-preview handler must exist");
const previewCode = ts.transpileModule(previewHandler.getText(ast), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
async function previewScenario({ dirty = true, saveOk = true, busy = false, editable = true } = {}) {
  const calls = [];
  const form = { description_tc: "New copy\n🎄" };
  const open = vm.runInNewContext(previewCode + "\nopenSavedPreview;", {
    saveInFlightRef: { current: busy },
    previewing: false, uploading: false, translating: false, editable,
    eventId: "test-event", form,
    lastSerializedFormRef: { current: dirty ? "" : JSON.stringify(form) },
    setPreviewing: (value) => calls.push(["previewing", value]),
    setMessage: (value) => calls.push(["message", value]),
    saveEvent: async () => { calls.push(["save"]); return saveOk; },
    router: { push: (url) => calls.push(["navigate", url]) },
  }, { timeout: 1000 });
  await open();
  return calls;
}
const dirtyPreview = await previewScenario();
assert.deepEqual(dirtyPreview, [["previewing", true], ["save"], ["navigate", "/merchant/events/test-event/preview"]]);
assert.deepEqual(await previewScenario({ saveOk: false }), [["previewing", true], ["save"], ["previewing", false]]);
assert.deepEqual(await previewScenario({ dirty: false }), [["previewing", true], ["navigate", "/merchant/events/test-event/preview"]]);
assert.deepEqual(await previewScenario({ busy: true }), []);
assert.deepEqual(await previewScenario({ editable: false }), [["navigate", "/merchant/events/test-event/preview"]]);
assert.ok(source.includes("inert={previewing}"), "Editor must not accept edits while preparing preview");
assert.ok(source.includes('mode === "detail" ? "mt-3 whitespace-pre-wrap'), "Detail preview must show multiline copy");

console.log("Merchant promotional copy regression passed: original text, safe extraction, invalid dates, edit protection and preview contract.");
