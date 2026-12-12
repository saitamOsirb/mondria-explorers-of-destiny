import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const server = new URL("../../../server/", import.meta.url);

test("Explorers runs from the Go entrypoint independently of compatibility fixtures", () => {
  const files = readdirSync(server);
  assert.ok(files.includes("main.go"));
  assert.ok(!files.some(file => file.endsWith(".ts")));
  const entry = readFileSync(new URL("main.go", server), "utf8");
  assert.match(entry, /func main\(\)/);
  assert.match(entry, /GET \/explorers-campaign/);
  assert.match(entry, /ListenAndServe\(\)/);
  for (const file of files.filter(name => name.endsWith(".go"))) {
    assert.doesNotMatch(readFileSync(new URL(file, server), "utf8"), /tests\/compat|mondria-chronicles\//);
  }
});
