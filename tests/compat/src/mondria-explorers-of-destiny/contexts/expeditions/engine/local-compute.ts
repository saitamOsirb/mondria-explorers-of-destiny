import { beginSkyDungeon, stepSkyDungeon } from "./engine.js";
import { projectDungeonClientView } from "./client-projection.js";
import { beginDungeonCoopExpedition, stepDungeonCoopExpedition } from "./coop-expedition-engine.js";

/** Explorers compute adapter for the integrated server composition. */
export const localDungeonCompute = {
  async beginSolo(input: Parameters<typeof beginSkyDungeon>[0]) { return beginSkyDungeon(input); },
  async projectSolo(run: Parameters<typeof projectDungeonClientView>[0]) { return projectDungeonClientView(run); },
  async stepSolo(...args: Parameters<typeof stepSkyDungeon>) { return stepSkyDungeon(...args); },
  async beginCoop(...args: Parameters<typeof beginDungeonCoopExpedition>) {
    return beginDungeonCoopExpedition(...args);
  },
  async stepCoop(...args: Parameters<typeof stepDungeonCoopExpedition>) {
    return stepDungeonCoopExpedition(...args);
  },
};
