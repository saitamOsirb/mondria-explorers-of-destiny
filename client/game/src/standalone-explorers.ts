import { mountStandaloneGame } from "../../src/shared/browser/standalone-game.js";
import { loadExplorersSettings, EXPLORERS_SETTINGS_KEY } from "./explorers-settings.js";
import { openExplorersSettings } from "./lobby/explorers-settings-window.js";
import { openAccountCampaigns } from "./lobby/account-campaigns.js";
import { DUNGEON_FALLBACK_OPUS } from "./audio/dungeon-audio-catalog.js";
import type { AppLanguage } from "../../src/shared/i18n.js";

import { setGraphicsFilter } from "./graphics-remaster.js";
let settings = loadExplorersSettings();
setGraphicsFilter(settings.graphicsFilter);
window.addEventListener("storage", event => {
  if (event.key === EXPLORERS_SETTINGS_KEY) { settings = loadExplorersSettings(); setGraphicsFilter(settings.graphicsFilter); }
});
const audio = document.createElement("audio");
audio.loop = true;
audio.src = DUNGEON_FALLBACK_OPUS;
audio.preload = "auto";
let musicRequested = true;
function resumeRequestedMusic(): void {
  if (musicRequested && audio.paused && settings.musicVolume > 0) {
    audio.volume = settings.musicVolume;
    void audio.play().catch(error => console.debug("Title audio playback:", error));
  }
}
for (const event of ["pointerdown", "keydown", "click"] as const) document.addEventListener(event, resumeRequestedMusic, true);
audio.addEventListener("error", () => console.warn("Title Opus audio unavailable", audio.error));
function playMusic(playing: boolean): void {
  musicRequested = playing;
  audio.volume = settings.musicVolume;
  if (playing) resumeRequestedMusic();
  else audio.pause();
}
function openSettings(language: AppLanguage): void {
  openExplorersSettings(document, settings, language, value => {
    settings = value;
    setGraphicsFilter(settings.graphicsFilter);
    audio.volume = settings.musicVolume;
    resumeRequestedMusic();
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
