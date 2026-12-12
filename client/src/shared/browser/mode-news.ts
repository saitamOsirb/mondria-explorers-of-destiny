import { gameVersion } from "./game-versions.js";
import { t, type AppLanguage } from "../i18n.js";
export type NewsMode = "chronicles" | "explorers" | "arena";
export interface ModeNewsEntry {
  readonly id?: string;
  readonly mode?: NewsMode | "shared";
  title: Record<string, string>;
  description: Record<string, string>;
}
export interface ModeNewsRelease {
  version: string;
  gameVersions?: Partial<Record<NewsMode, string>>;
  legacyVersion?: boolean;
  date: string;
  kind: string;
  entries: ModeNewsEntry[];
}
/** Filter entries before limiting releases. Unknown or missing modes fail closed. */
export function filterModeNews(payload: unknown, mode: NewsMode): ModeNewsRelease[] {
  if (typeof payload !== "object" || payload === null || !("releases" in payload) ||
      !Array.isArray(payload.releases)) throw new Error("Invalid news feed");
  return (payload.releases as ModeNewsRelease[])
    .filter(release => release && typeof release.version === "string" && Array.isArray(release.entries))
    .map(release => {
      const version = release.gameVersions?.[mode];
      const independent = typeof version === "string" && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version);
      return { ...release, version: independent ? version : release.version, legacyVersion: !independent,
        entries: release.gameVersions && !independent ? [] : release.entries.filter(entry => entry &&
          (entry.mode === mode || entry.mode === "shared")) };
    })
    .filter(release => release.entries.length > 0).slice(0,40);
}
export async function loadModeNews(mode: NewsMode): Promise<ModeNewsRelease[]> {
  const response = await fetch("/news/changelog.json", { cache: "no-cache" });
  if (!response.ok) throw new Error("HTTP " + response.status);
  return filterModeNews(await response.json(),mode);
}
/** Shared lobby news dialog; Chronicles retains its existing world panel. */
export function openModeNews(host: HTMLElement, mode: NewsMode, language: AppLanguage): void {
  const doc=host.ownerDocument;
  if(host.querySelector("dialog[data-mode-news]")) return;
  const dialog=doc.createElement("dialog");
  dialog.dataset.modeNews=mode;
  dialog.setAttribute("aria-label",t(language,"panelNews"));
  dialog.style.cssText="box-sizing:border-box;width:min(620px,92vw);max-height:85vh;overflow:auto;padding:20px;border:2px solid #759bad;border-radius:14px;background:#142b3b;color:#f5f7fa;font:inherit;box-shadow:0 12px 48px #0009;";
  const header=doc.createElement("header");
  header.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:12px;";
  const title=doc.createElement("h2"); title.textContent=t(language,"panelNews")+" · v"+gameVersion(mode);
  const close=doc.createElement("button"); close.type="button";close.textContent=t(language,"closeWindow");
  close.addEventListener("click",()=>dialog.close());
  header.append(title,close);
  const feed=doc.createElement("section");feed.setAttribute("aria-live","polite");
  dialog.append(header,feed);host.append(dialog);
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
  dialog.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();dialog.close();}});
  dialog.showModal();
  const render=async():Promise<void>=>{
    feed.textContent=t(language,"newsLoading");
    try {
      const releases=await loadModeNews(mode);
      if(!dialog.isConnected)return;
      feed.replaceChildren();
      if(!releases.length) feed.textContent=language==="es"?"Todavía no hay novedades.":language==="pt-BR"?"Ainda não há novidades.":"No updates yet.";
      for(const release of releases){
        const article=doc.createElement("article");
        article.style.cssText="border-top:1px solid #759bad66;padding:12px 0;";
        const meta=doc.createElement("small");meta.textContent="v"+release.version+(release.legacyVersion ? (language==="en"?" (historical)":" (histórica)") : "")+" · "+release.date;article.append(meta);
        for(const entry of release.entries){
          const h=doc.createElement("h3");h.textContent=entry.title?.[language]??entry.title?.es??t(language,"newsFallbackEntry");
          const p=doc.createElement("p");p.textContent=entry.description?.[language]??entry.description?.es??"";
          article.append(h,p);
        }
        feed.append(article);
      }
    }catch{
      if(!dialog.isConnected)return;
      feed.textContent=t(language,"newsFailed");
      const retry=doc.createElement("button");retry.type="button";retry.textContent=t(language,"newsRetry");
      retry.addEventListener("click",()=>void render());feed.append(retry);
    }
  };
  void render();
}
