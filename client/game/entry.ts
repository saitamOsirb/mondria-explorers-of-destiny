import { bootstrapGame } from "../src/shared/browser/bootstrap-game.js";
bootstrapGame(() => import("./src/standalone-explorers.js"));
