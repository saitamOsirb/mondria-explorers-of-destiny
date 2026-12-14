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
let retryTimer: number | undefined;
let playPending = false;
function cancelMusicRetry(): void {
  if (retryTimer !== undefined) window.clearTimeout(retryTimer);
  retryTimer = undefined;
}
function scheduleMusicRetry(): void {
  if (!musicRequested || settings.musicVolume <= 0 || retryTimer !== undefined) return;
  retryTimer = window.setTimeout(() => { retryTimer = undefined; resumeRequestedMusic(); }, 1500);
}
function resumeRequestedMusic(): void {
  if (musicRequested && audio.paused && !playPending && settings.musicVolume > 0) {
    audio.volume = settings.musicVolume;
    playPending = true;
    void audio.play().then(() => {
      if (!musicRequested || settings.musicVolume <= 0) audio.pause();
      else cancelMusicRetry();
    }).catch(error => {
      console.debug("Title audio playback:", error);
      // Autoplay denial requires a fresh gesture; network/abort failures can recover.
      if (error?.name !== "NotAllowedError") scheduleMusicRetry();
    }).finally(() => { playPending = false; });
  }
}
for (const event of ["pointerdown", "keydown", "click"] as const) document.addEventListener(event, resumeRequestedMusic, true);
audio.addEventListener("error", () => console.warn("Title Opus audio unavailable", audio.error));
window.addEventListener("online", resumeRequestedMusic);
window.addEventListener("focus", resumeRequestedMusic);
document.addEventListener("visibilitychange", () => { if (!document.hidden) resumeRequestedMusic(); });
audio.addEventListener("pause", () => { if (musicRequested) scheduleMusicRetry(); });
function playMusic(playing: boolean): void {
  musicRequested = playing;
  audio.volume = settings.musicVolume;
  if (playing) resumeRequestedMusic();
  else { cancelMusicRetry(); audio.pause(); }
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
      playMusic(true);
      void game.signOut();
    }, () => settings, playMusic, value => game.setLanguage(value), () => openSettings(game.language));
  },
  settings: openSettings,
  playIntro: () => playMusic(true),
});
