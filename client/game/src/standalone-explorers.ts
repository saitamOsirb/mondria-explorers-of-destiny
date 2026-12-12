import { mountStandaloneGame } from "../../src/shared/browser/standalone-game.js";
import { loadExplorersSettings } from "./explorers-settings.js";
import { openExplorersSettings } from "./lobby/explorers-settings-window.js";
import { openAccountCampaigns } from "./lobby/account-campaigns.js";
import { DUNGEON_FALLBACK_OPUS, DUNGEON_FALLBACK_THEME } from "./audio/dungeon-audio-catalog.js";
import type { AppLanguage } from "../../src/shared/i18n.js";

let settings = loadExplorersSettings();
const audio = document.createElement("audio");
audio.loop = true;
for (const [src, type] of [[DUNGEON_FALLBACK_OPUS, "audio/ogg"], [DUNGEON_FALLBACK_THEME, "audio/mpeg"]] as const) {
  const source = document.createElement("source");
  source.src = src;
  source.type = type;
  audio.append(source);
}
function playMusic(playing: boolean): void {
  audio.volume = settings.musicVolume;
  if (playing) void audio.play().catch(() => {});
  else audio.pause();
}
function openSettings(language: AppLanguage): void {
  openExplorersSettings(document, settings, language, value => {
    settings = value;
    audio.volume = settings.musicVolume;
  });
}
mountStandaloneGame({
  collapsibleLocalAccount: true,
  enter(game) {
    game.showGame();
    playMusic(true);
    const close = openAccountCampaigns(game.language, () => {
      close();
      playMusic(false);
      void game.signOut();
    }, () => settings, playMusic, value => game.setLanguage(value), () => openSettings(game.language));
  },
  settings: openSettings,
  playIntro: () => playMusic(true),
});
