// Source: pret/pmd-red ce5a84a02e9bc5101977908da470fa85fc59e5ff,
// src/main_loops.c, sTalkKindTable. These scenes have an explicit case 1
// and a default branch; native values 2 and 3 select the default.
export function nativePartnerTalkKind(dex:number):1|2|3 {
 return dex===7||dex===158?1:dex===255||dex===152?3:2;
}
export function rescueDialogueVariant(dex:number):0|1 {
 return nativePartnerTalkKind(dex)===1?1:0;
}
