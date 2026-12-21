// Generate a frozen migration and the offline copy from the same authored text.
// Never regenerate an applied migration with different content or reuse IDs.
import fs from "node:fs";
import assert from "node:assert/strict";
const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const write = (path, text) =>
  fs.writeFileSync(new URL(path, import.meta.url), text);
const sets = read("sets.txt")
  .trim()
  .split(/\n\n/)
  .map((group) => {
    const [header, ...rest] = group.split("\n");
    const [primary, secondary, icons] = header.slice(2).split("|");
    const first = rest.slice(0, 20),
      last = rest.slice(21);
    assert.equal(rest[20], "---");
    assert.equal(new Set(first).size, 20);
    assert.equal(new Set(last).size, 25);
    assert.equal([...icons].length, 7);
    return { tags: [primary, secondary], icons, first, last };
  });
assert.equal(sets.length, 20);
const text = JSON.stringify(sets);
assert(!text.includes("$sets$"));
write("../../data/deck.json", JSON.stringify(sets, null, 2) + "\n");
const sql = read("catalog.sql.in").replace("/*DECK*/", () => text);
write("../../supabase/migrations/202612210001_catalog.sql", sql);
