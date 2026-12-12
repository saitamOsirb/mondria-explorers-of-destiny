export const APPEARANCE_PALETTE_SIZE = 32768;

export function validCreationColors(sprite: number, colors: number): boolean {
  return Number.isInteger(colors) && colors >= 0 && colors < APPEARANCE_PALETTE_SIZE &&
    (colors === 0 || (Number.isInteger(sprite) && ((sprite >= 401 && sprite <= 409) || (sprite >= 1200 && sprite <= 1205))));
}

export function packCharacterAppearance(sprite: number, colors: number): number {
  return colors !== 0 && validCreationColors(sprite, colors) ? sprite * APPEARANCE_PALETTE_SIZE + colors : 0;
}

export function appearanceColorsForSprite(sprite: number, appearance: number): number {
  if (!Number.isInteger(appearance) || Math.floor(appearance / APPEARANCE_PALETTE_SIZE) !== sprite) return 0;
  const colors = appearance % APPEARANCE_PALETTE_SIZE;
  return validCreationColors(sprite, colors) ? colors : 0;
}

export const CREATION_APPEARANCE_STORAGE = "appearance.creation.v1";

export function isPackedCharacterAppearance(appearance: number): boolean {
  const sprite = Math.floor(appearance / APPEARANCE_PALETTE_SIZE);
  return appearanceColorsForSprite(sprite, appearance) > 0;
}
