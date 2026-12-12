import { beginSkyDungeon, stepSkyDungeon, type NewDungeonRun } from "./engine/engine.js";
import { beginDungeonCoopExpedition, stepDungeonCoopExpedition } from "./engine/coop-expedition-engine.js";
import type { DungeonAction, DungeonRun } from "./engine/types.js";
import type { DungeonClientView } from "../../../shared/dungeon-client-view.js";
import type { DungeonPoint } from "./engine/types.js";
import type { DungeonCoopExpedition, TrustedDungeonCoopPokemon } from "./engine/coop-expedition-engine.js";

export type DungeonComputeRequest =
  | { readonly operation: "solo.begin"; readonly input: NewDungeonRun }
  | { readonly operation: "solo.project"; readonly run: DungeonRun }
  | { readonly operation: "solo.step"; readonly run: DungeonRun; readonly action: DungeonAction;
      readonly occupiedAllies?: readonly DungeonPoint[] }
  | { readonly operation: "coop.begin"; readonly instanceId: string; readonly seed: number;
      readonly stageId: string; readonly members: readonly TrustedDungeonCoopPokemon[] }
  | { readonly operation: "coop.step"; readonly expedition: DungeonCoopExpedition;
      readonly playerId: number; readonly action: DungeonAction };

export type DungeonComputeResult =
  | ReturnType<typeof beginSkyDungeon>
  | DungeonClientView
  | ReturnType<typeof stepSkyDungeon>
  | ReturnType<typeof beginDungeonCoopExpedition>
  | ReturnType<typeof stepDungeonCoopExpedition>;

