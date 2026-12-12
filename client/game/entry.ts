import { bootstrapGame } from "../src/shared/browser/bootstrap-game.js";
bootstrapGame("explorers", () => import("./src/standalone-explorers.js"));
