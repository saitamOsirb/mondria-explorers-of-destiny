import { PMDO_GROUND_DEFINITIONS } from "../../../../shared/pmdo-ground-map-snapshot.js";
import { PmdoGroundPresence } from "./pmdo-ground-presence.js";
import { DungeonTownPresence } from "./town-presence.js";

export function createDungeonPresence() {
  return {
    town: new DungeonTownPresence(),
    ground: new PmdoGroundPresence(PMDO_GROUND_DEFINITIONS),
  };
}
