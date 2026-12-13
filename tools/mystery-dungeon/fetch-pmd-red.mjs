#!/usr/bin/env node
/**
 * Download a pinned, public research reference in a Git-ignored local folder.
 * Never uploads Nintendo ROMs, sprites, audio, map data or the decomp tree.
 * Usage: node tools/mystery-dungeon/fetch-pmd-red.mjs
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { PMD_RED_COMMIT, storyReferencePath, assertStoryReference } from "./pmd-red-story-reference.mjs";

export const PMD_RED_URL = "https://github.com/pret/pmd-red.git";
export { PMD_RED_COMMIT };
const target = storyReferencePath();

function git(args) {
  const result = spawnSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (result.error || result.status !== 0) {
    throw new Error("git " + args.join(" ") + " failed: " +
      (result.stderr || result.error?.message || result.status));
  }
  return result.stdout.trim();
}

if (existsSync(target)) {
  // Existing local work belongs to the developer: never reset, pull or overwrite.
  const current = git(["-C", target, "rev-parse", "HEAD"]);
  if (current !== PMD_RED_COMMIT) {
    throw new Error("The local pmd-red checkout is at " + current +
      "; expected " + PMD_RED_COMMIT + ". Review or relocate it manually.");
  }
  assertStoryReference(target);
  console.log("pmd-red reference already present at " + PMD_RED_COMMIT + " (" + target + ")");
} else {
  mkdirSync(dirname(target), { recursive: true });
  const staging = mkdtempSync(join(dirname(target), ".pmd-red-install-"));
  try {
    git(["-C", staging, "init", "--quiet"]);
    git(["-C", staging, "remote", "add", "origin", PMD_RED_URL]);
    git(["-C", staging, "fetch", "--depth", "1", "origin", PMD_RED_COMMIT]);
    git(["-C", staging, "-c", "advice.detachedHead=false", "checkout", "--detach", "FETCH_HEAD"]);
    if (git(["-C", staging, "rev-parse", "HEAD"]) !== PMD_RED_COMMIT) {
      throw new Error("The downloaded reference does not match the pinned commit.");
    }
    assertStoryReference(staging);
    renameSync(staging, target);
    console.log("pmd-red checked out locally at " + PMD_RED_COMMIT + " (" + target + ")");
  } catch (error) {
    // Keep the staging folder for inspection; do not delete a partial download.
    console.error("Reference download failed; inspect " + staging);
    throw error;
  }
}
