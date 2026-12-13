import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const server = new URL("../../../", import.meta.url);
const src = new URL("src/", server);
const tests = new URL("test/", server);

test("Explorers separates production source and tests by context", () => {
  assert.ok(readdirSync(server).includes("src"));
  assert.ok(readdirSync(server).includes("test"));
  assert.ok(!readdirSync(server).some(file => file.endsWith(".go") || file.endsWith(".ts")));
  const entry = readFileSync(new URL("main.go", src), "utf8");
  assert.match(entry, /func main\(\)/);
  assert.match(entry, /app\.Run\(\)/);
  assert.match(readFileSync(new URL("app/http.go", src), "utf8"), /GET \/explorers-campaign/);
  assert.match(readFileSync(new URL("app/bootstrap.go", src), "utf8"), /ListenAndServe\(\)/);
  for (const name of ["auth", "campaign", "config", "dungeon/layout", "dungeon/combat", "dungeon/progression", "dungeon/combatdata", "expedition", "persistence", "protocol", "town"]) {
    assert.ok(readdirSync(new URL(name + "/", src)).some(file => file.endsWith(".go")), name);
  }
  function inspect(dir: URL, testOnly: boolean): number {
    let count = 0;
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (item.isDirectory()) count += inspect(new URL(item.name + "/", dir), testOnly);
      else if (item.name.endsWith(".go")) {
        // Shared synthetic fixtures are importable Go packages, not production code.
        const fixture = testOnly && dir.pathname.endsWith("/fixture/");
        assert.equal(item.name.endsWith("_test.go"), testOnly && !fixture, item.name);
        if (fixture) assert.match(readFileSync(new URL(item.name, dir), "utf8"), /^package fixture\b/m);
        if (!testOnly) assert.doesNotMatch(readFileSync(new URL(item.name, dir), "utf8"), /server\/test\//);
        assert.doesNotMatch(readFileSync(new URL(item.name, dir), "utf8"), /(?:tests\/compat|server\/test\/compat)|mondria-chronicles\//);
        count++;
      }
    }
    return count;
  }
  assert.ok(inspect(src, false) > 0);
  assert.ok(readdirSync(new URL("compat/", tests)).includes("package.json"));
  assert.ok(inspect(new URL("unit/", tests), true) > 0);
  assert.ok(inspect(new URL("integration/", tests), true) > 0);
});
