import type { AppLanguage } from "./i18n.js";
import { PORTUGUESE_MOVE_NAMES, SPANISH_MOVE_NAMES } from "./move-localization-data.js";

/** Normalize typography and protocol variants without changing the battle move identifier. */
export function moveLookupKey(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

const MOVE_ALIASES: Readonly<Record<string, string>> = {
  VICEGRIP: "VISEGRIP",
  FAINTATTACK: "FEINTATTACK",
  HIJUMPKICK: "HIGHJUMPKICK",
};

/** Human-readable move name. Never send this translated string to the server. */
export function localizeMoveName(name: string, language: AppLanguage): string {
  if (!name.trim() || language === "en") return name;
  const key = moveLookupKey(name);
  const canonical = MOVE_ALIASES[key] ?? key;
  const names = language === "pt-BR" ? PORTUGUESE_MOVE_NAMES : SPANISH_MOVE_NAMES;
  return names[canonical] ?? name;
}
