import { DUNGEON_STAGE_PREVIEWS } from "./stages.js";
import { dungeonCampaignBeat } from "./campaign-content.js";

/** Mondria-authored narrative guide grounded in the Red Rescue Team rescue order.
 * This is a read-only projection of server-cleared runs, not a cutscene engine.
 * The scene text is original and intentionally not transcribed from the ROM.
 */
const ARCS = [
  "formation","formation","formation","formation","formation",
  "storm","storm","storm",
  "fugitive","fugitive","fugitive","fugitive","fugitive","fugitive","fugitive",
  "catastrophe","catastrophe","catastrophe","catastrophe",
] as const;

export type RescueStoryArc = "formation"|"storm"|"fugitive"|"catastrophe";
export type RescueStoryStatus = "cleared"|"current"|"locked";

export interface RescueStoryChapter {
  readonly id: string;
  readonly index: number;
  readonly arc: RescueStoryArc;
  readonly status: RescueStoryStatus;
  readonly nameEs: string;
  readonly name: string;
  readonly speakerName: string;
  readonly speakerSpeciesId: number|null;
  readonly objectiveEs: string;
  readonly introductionEs: string;
  readonly conclusionEs: string;
}

/** Index comes exclusively from the server's longest cleared stage prefix.
 * Client-only combat previews and read-mail flags never update this index.
 */
export function rescueStoryChapters(unlockedStageIndex:number):readonly RescueStoryChapter[]{
  if(!Number.isSafeInteger(unlockedStageIndex)||unlockedStageIndex<0||
    unlockedStageIndex>DUNGEON_STAGE_PREVIEWS.length)return [];
  return DUNGEON_STAGE_PREVIEWS.map((stage,index)=>{
    const beat=dungeonCampaignBeat(stage.id);
    if(!beat)throw new Error("Rescue story missing narrative: "+stage.id);
    return {
      id:stage.id,index,arc:ARCS[index]!,
      status:index<unlockedStageIndex?"cleared":
        index===unlockedStageIndex?"current":"locked",
      nameEs:stage.nameEs,name:stage.name,
      speakerName:beat.speakerName,speakerSpeciesId:beat.speakerSpeciesId,
      objectiveEs:stage.objectiveEs,introductionEs:beat.introEs,
      conclusionEs:beat.successEs,
    };
  });
}

export function currentRescueStoryChapter(index:number):RescueStoryChapter|null{
  return rescueStoryChapters(index).find(chapter=>chapter.status==="current")??null;
}

/** Previously completed checkpoint only: no future NPC/plot information leaks. */
export function previousRescueStoryChapter(index:number):RescueStoryChapter|null{
  return rescueStoryChapters(index).filter(chapter=>chapter.status==="cleared").at(-1)??null;
}
/** Index 19 is the terminal checkpoint, only emitted once the final run
 * has been cleared in persistence. Index 18 means the last stage is available.
 */
export function rescueStoryCompleted(index:number):boolean {
  return index===DUNGEON_STAGE_PREVIEWS.length;
}

