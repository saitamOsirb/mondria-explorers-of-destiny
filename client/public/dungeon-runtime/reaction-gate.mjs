// One gate per reaction. Completion is driven by the actual media callbacks,
// not an estimated duration. Discard the gate when leaving the scene.
export function createReactionGate() {
  let state = "waiting";
  const pending = new Set(["visual", "audio"]);
  return {
    get state() { return state; },
    get blocked() { return state === "waiting" || state === "running"; },
    start() {
      if (state !== "waiting") return false;
      state = "running";
      return true;
    },
    settle(channel) {
      if (state !== "running" || !pending.delete(channel)) return false;
      if (pending.size !== 0) return false;
      state = "complete";
      return true;
    },
    cancel() {
      if (state !== "waiting" && state !== "running") return false;
      state = "cancelled";
      pending.clear();
      return true;
    }
  };
}
