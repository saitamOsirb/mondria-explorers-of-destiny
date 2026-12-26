import test from "node:test";
import assert from "node:assert/strict";
import { createReactionGate } from "../public/dungeon-runtime/reaction-gate.mjs";

test("waits for start and acknowledges both channels exactly once", () => {
  const gate = createReactionGate();
  assert.equal(gate.state, "waiting");
  assert.equal(gate.blocked, true);
  assert.equal(gate.settle("audio"), false);
  assert.equal(gate.start(), true);
  assert.equal(gate.start(), false);
  assert.equal(gate.settle("visual"), false);
  assert.equal(gate.blocked, true);
  assert.equal(gate.settle("visual"), false);
  assert.equal(gate.settle("invalid"), false);
  assert.equal(gate.settle("audio"), true);
  assert.equal(gate.blocked, false);
  assert.equal(gate.state, "complete");
  assert.equal(gate.settle("audio"), false);
  assert.equal(gate.cancel(), false);
});

test("audio may finish before the visual channel", () => {
  const gate = createReactionGate();
  gate.start();
  assert.equal(gate.settle("audio"), false);
  assert.equal(gate.blocked, true);
  assert.equal(gate.settle("visual"), true);
  assert.equal(gate.blocked, false);
});

test("cancelled reactions ignore late completion and cannot restart", () => {
  for (const started of [false, true]) {
    const old = createReactionGate();
    if (started) old.start();
    assert.equal(old.cancel(), true);
    assert.equal(old.start(), false);
    assert.equal(old.settle("audio"), false);
    assert.equal(old.settle("visual"), false);
    assert.equal(old.cancel(), false);
    assert.equal(old.state, "cancelled");
    assert.equal(old.blocked, false);
    const next = createReactionGate();
    assert.equal(next.blocked, true);
    assert.equal(next.state, "waiting");
  }
});
