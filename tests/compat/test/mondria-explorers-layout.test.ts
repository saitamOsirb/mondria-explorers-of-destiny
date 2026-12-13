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
  assert.match(entry, /app\.Run\(\)/);
  assert.match(readFileSync(new URL("internal/app/http.go", server), "utf8"), /GET \/explorers-campaign/);
  assert.match(readFileSync(new URL("internal/app/bootstrap.go", server), "utf8"), /ListenAndServe\(\)/);
  for (const name of ["auth", "campaign", "config", "dungeon/layout", "dungeon/combat", "expedition", "persistence", "protocol", "town"]) {
    assert.ok(readdirSync(new URL("internal/" + name + "/", server)).some(file => file.endsWith(".go")), name);
  }
  function inspect(dir: URL): void {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (item.isDirectory()) inspect(new URL(item.name + "/", dir));
      else if (item.name.endsWith(".go")) {
        assert.doesNotMatch(readFileSync(new URL(item.name, dir), "utf8"), /tests\/compat|mondria-chronicles\//);
      }
    }
  }
  inspect(server);
});
