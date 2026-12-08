import assert from "node:assert/strict";

export async function readPublicSearchPages(search) {
  const events = [];
  const seen = new Set();
  let total;
  let offset = 0;

  do {
    const page = await search(`?limit=100&offset=${offset}`);
    total ??= page.total;
    assert.equal(page.total, total, "Catalogue count changed during pagination");

    for (const event of page.events) {
      assert.ok(event.id && !seen.has(event.id), "Missing or duplicate event ID");
      seen.add(event.id);
      events.push(event);
    }

    assert.equal(page.nextOffset, events.length < total ? events.length : null);
    assert.ok(page.nextOffset === null || page.nextOffset > offset, "Pagination did not advance");
    offset = page.nextOffset;
  } while (offset !== null);

  assert.equal(events.length, total, "Catalogue pagination missed events");
  return { events, total };
}
