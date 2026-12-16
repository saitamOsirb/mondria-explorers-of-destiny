import { prepareRemasteredCanvas, drawRemasteredActor, currentGraphicsFilter, drawRemasteredMap, remasteredMapRevision, graphicsRevision, prepareRemasteredCanvas as prepareTownCanvas } from "../graphics-remaster.js";
import { activeGamepad } from "../../../src/shared/browser/gamepad/gamepad-device.js";
import { rescueWorldCameraZoom, rescueWorldCameraOffset } from "./rescue-world-camera.js";
import { rescueStoryBlocking } from "./rescue-story-blocking.js";
import { rescueStoryScene, rescueStorySceneLine } from "./rescue-story-scene.js";
import type { RescueStoryScene } from "./rescue-story-scene.js";
import { dungeonActorSpriteCache } from "../expedition/dungeon-actor-sprites.js";
import { dungeonPmdActorCache } from "../expedition/dungeon-pmd-actors.js";
import { TOWN_ACTOR_CANVAS_SIZE, townActorFrameLayout,
  townActorMotion } from "./town-actor-visual.js";
import { paintTownPlaza } from "./town-plaza-art.js";
import { pokemonOverworldNameplate, updatePokemonOverworldNameplate,
  POKEMON_OVERWORLD_NAMEPLATE_CSS } from "./pokemon-overworld-nameplate.js";
import { mountAwakeningIntro } from "./awakening-intro.js";
import { mountAwakeningReveal } from "./awakening-reveal.js";
import { DUNGEON_TOWN_PLACES, type DungeonTownLocale,
  type DungeonTownPage } from "./town-model.js";
import { friendAreaStatus, parseFriendAreaShop } from "./town-friend-areas.js";
import { parseTownGroundInteraction, townGroundDialogue,
  type GroundInteraction } from "./town-ground-dialogue.js";

const KEYS = { ArrowUp: "n", KeyW: "n", ArrowDown: "s", KeyS: "s",
  ArrowLeft: "w", KeyA: "w", ArrowRight: "e", KeyD: "e" } as const;
type Direction = (typeof KEYS)[keyof typeof KEYS];
export type TownPresenceCommand = {action:"leader-link-shop";role?:"hero"|"companion"} | {action:"leader-link-edit";role?:"hero"|"companion";mask:number;expectedRevision:number} | {action:"friend-area-shop"} | {action:"friend-area-buy";areaId:number} | { action: "join" | "leave" | "ping" | "interact" | "enter-ground" } |
  { action: "move"; direction: Direction } | { action: "chat"; message: string };
interface Avatar { id: number; name: string; species: number; level?: number; x: number; y: number; facing: Direction; npc?: true }
interface SceneActor { node: HTMLElement; sprite: HTMLCanvasElement; fallback: HTMLElement; avatar: Avatar; movedAt: number; walkStartedAt: number }
const FACING = { s: 0, e: 2, n: 4, w: 6 } as const;
type Place = DungeonTownPage | "expeditions";

const LEGACY_ENTRANCES = [
  { place: "base", x: 8, y: 8 }, { place: "shops", x: 27, y: 8 },
  { place: "mailbox", x: 7, y: 18 }, { place: "post", x: 14, y: 7 },
  { place: "dojo", x: 27, y: 15 }, { place: "expeditions", x: 18, y: 19 },
] as const;
// World coordinates are 8px tiles on the user-supplied 960x720 Square.
const ENTRANCES = [
  { place: "base", x: 3, y: 41 }, { place: "shops", x: 37, y: 36 },
  { place: "mailbox", x: 10, y: 41 }, { place: "post", x: 115, y: 41 },
  { place: "dojo", x: 65, y: 86 }, { place: "expeditions", x: 63, y: 64 },
] as const;

const WORDS = {
  es: { connecting: "Conectando a la plaza…", unavailable: "Plaza no disponible. Reconectando…",
    online: "en la plaza", label: "Plaza Pokémon", guide: "Flechas o WASD para caminar",
    chat: "Chat de cercanía", send: "Enviar", interact: "E · Hablar / entrar" },
  en: { connecting: "Connecting to the square…", unavailable: "Square unavailable. Reconnecting…",
    online: "in the square", label: "Pokémon Square", guide: "Move with the arrows or WASD",
    chat: "Nearby chat", send: "Send", interact: "E · Talk / enter" },
  "pt-BR": { connecting: "Conectando à praça…", unavailable: "Praça indisponível. Reconectando…",
    online: "na praça", label: "Praça Pokémon", guide: "Use as setas ou WASD para andar",
    chat: "Chat de proximidade", send: "Enviar", interact: "E · Falar / entrar" },
};

const STYLE = [
  ".md-plaza{position:relative;display:block;width:100%;height:100%;min-height:0;overflow:hidden;color:#fae9bc}",
  ".md-plaza__map{position:absolute;inset:0;min-width:0;min-height:0;background:#315d47;overflow:hidden;outline-offset:-3px}",
  ".md-plaza [hidden]{display:none}",
  ".md-plaza__map:focus-visible{outline:2px solid #ffdb91}",
  ".md-plaza__stage{position:absolute;top:0;left:0;transform-origin:top left;z-index:0;transition:transform 150ms linear;will-change:transform}",
  ".md-plaza__stage>canvas{display:block;width:100%;height:100%;image-rendering:pixelated}",
  ".md-plaza__actor,.md-plaza__door{position:absolute}",
  POKEMON_OVERWORLD_NAMEPLATE_CSS,
  ".md-plaza__actor{z-index:2;pointer-events:none;transform:translate(-50%,-50%);width:calc(48px * var(--town-zoom, 1));height:calc(48px * var(--town-zoom, 1));transition:left 150ms linear,top 150ms linear}",
  ".md-plaza__actor canvas{display:block;width:100%;height:100%;image-rendering:pixelated}",
  ".md-plaza__actor>div{position:absolute;inset:0;display:grid;place-items:center}",
  ".md-plaza__actor>div img{width:calc(20px * var(--town-zoom, 1));height:calc(20px * var(--town-zoom, 1));object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 2px #283b35)}",
  ".md-plaza__actor>.md-overworld-nameplate{position:absolute;bottom:calc(50% + 20px * var(--town-zoom, 1) + 5px);left:50%;transform:translateX(-50%);z-index:3}",

  ".md-plaza__actor[data-facing=w] img{transform:scaleX(-1)}",
  ".md-plaza__actor[data-walking=true] img{animation:md-plaza-step 135ms ease-out}",
  "@keyframes md-plaza-step{50%{translate:0 -3px}}",
  ".md-plaza__door{z-index:3;transform:translate(-50%,-50%);border:1px solid #efc782;border-radius:4px;background:#513d2ce9;color:#fff0b8;max-width:180px;padding:3px 6px;font-size:11px;white-space:nowrap;cursor:pointer}",
  ".md-plaza__controls{position:absolute;z-index:5;left:14px;bottom:12px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:7px 9px;border:1px solid #a58d5e;border-radius:6px;background:#132a2ee6;font-size:12px;max-width:calc(100% - 28px)}",
  ".md-plaza button{cursor:pointer}",
  ".md-plaza__controls button,.md-plaza__form button{min-height:30px;min-width:32px;color:#fff0c8;background:#294d42;border:1px solid #a58d5e;border-radius:4px}",
  ".md-plaza__chat{position:absolute;z-index:5;left:14px;bottom:112px;width:min(340px,calc(100% - 28px));max-height:80px;overflow:auto;margin:0;padding:5px 8px;list-style:none;border:1px solid #4f665d;border-radius:5px;background:#182e33dd;font-size:12px;overflow-wrap:anywhere}",
  ".md-plaza__chat:empty{display:none}",
  ".md-plaza__form{position:absolute;z-index:5;left:14px;bottom:68px;display:flex;gap:6px;width:min(340px,calc(100% - 28px))}",
  ".md-plaza__form input{flex:1;min-width:0;background:#193038;color:#fff0c8;border:1px solid #8b9e86;border-radius:4px;padding:6px}",
  ".md-plaza__dialog{position:absolute;z-index:8;right:18px;bottom:18px;width:min(440px,calc(100% - 36px));display:flex;flex-direction:column;gap:10px;padding:16px;border:3px solid #d4ab6e;border-radius:9px;background:linear-gradient(#294956f7,#142b3af9);box-shadow:0 6px 28px #07131de0;color:#fff1cc}",
  ".md-plaza__dialog h3{margin:0;color:#ffe09f;font:700 20px Georgia,serif}",
  ".md-plaza__story{position:absolute;z-index:10;bottom:82px;left:50%;transform:translateX(-50%);width:min(520px,calc(100% - 24px));padding:16px;border:3px solid #d4ab6e;border-radius:9px;background:#172f3aef;color:#fff1cc;box-shadow:0 8px 26px #08171cdb}",
  ".md-plaza__story h3{margin:0 0 10px;font:700 19px Georgia,serif;color:#ffe1a7}",
  ".md-plaza__story p{margin:0 0 12px;line-height:1.55;font-size:14px}",
  ".md-plaza__story button{min-height:36px;padding:7px 12px;border:1px solid #d4ab6e;border-radius:5px;background:#40634b;color:#fff5dc}",
  ".md-plaza__story-actions{display:flex;gap:8px;justify-content:flex-end}",
  ".md-plaza__story-actor{position:absolute;z-index:4;width:20px;height:20px;transform:translate(-50%,-100%);pointer-events:none;transition:left 260ms linear,top 260ms linear}",
  ".md-plaza__story-actor img{display:block;width:100%;height:100%;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 2px #1b382b)}",
  ".md-plaza__story-actor-name{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);white-space:nowrap;font:700 4px sans-serif;color:#ffdfa5;text-shadow:0 1px #132b31,1px 0 #132b31}",
  ".md-plaza__dialog p{margin:0;line-height:1.5;font-size:14px}",
  ".md-plaza__dialog-actions{display:flex;flex-wrap:wrap;gap:9px}",
  ".md-plaza__dialog-actions button{min-height:36px;padding:7px 12px;border:2px solid #ba9157;border-radius:5px;background:#486e48;color:#fff5d4}",
  ".md-plaza__dialog-actions button:hover{background:#638b58}",
  "@media(max-width:580px){.md-plaza__controls{left:8px;bottom:8px}.md-plaza__controls span:first-child{display:none}.md-plaza__form{left:8px;bottom:61px;width:min(320px,calc(100% - 16px))}.md-plaza__chat{left:8px;bottom:103px;width:min(320px,calc(100% - 16px))}}",
  "@media(prefers-reduced-motion:reduce){.md-plaza__stage,.md-plaza__actor{transition:none}.md-plaza__actor img{animation:none!important}}",
].join("\n");

export class DungeonTownPresenceView {
  public readonly element: HTMLElement;
  private readonly map: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private townMapSource:HTMLCanvasElement|null=null;
  private townMapPaintKey="";
  private readonly status: HTMLElement;
  private readonly log: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly chatButton: HTMLButtonElement;
  private readonly interactButton: HTMLButtonElement;
  private readonly dialogue: HTMLElement;
  private readonly dialogueTitle: HTMLElement;
  private readonly dialogueBody: HTMLElement;
  private readonly friendShopList: HTMLElement;
  private friendClubActive=false;
  private linkShopActive=false;
  private readonly dialogueAction: HTMLButtonElement;
  private readonly groundEntryAction: HTMLButtonElement;
  private readonly storyButton: HTMLButtonElement;
  private readonly storyOverlay: HTMLElement;
  private readonly storyTitle: HTMLElement;
  private readonly storyBody: HTMLElement;
  private readonly storyNext: HTMLButtonElement;
  private storyCheckpoint: number | null = null;
  private storyActive: RescueStoryScene | null = null;
  private storyLineIndex = 0;
  private serverTerrain: readonly string[] = [];
  private storyActor: HTMLElement | null = null;
  private storyActorToken = 0;
  private readonly actors = new Map<number, SceneActor>();
  private readonly doors = new Map<Place, HTMLButtonElement>();
  private readonly words: (typeof WORDS)[DungeonTownLocale];
  private self: number | null = null;
  private columns = 36;
  private rows = 22;
  private lastHeard = 0;
  private lastMove = -Infinity;
  private held = new Map<string,Direction>();
  private inputFrame:number|undefined;
  private padConfirm=false;
  private readonly releaseKey=(event:KeyboardEvent)=>{this.held.delete(event.code);};
  private readonly releaseInput=()=>{this.held.clear();this.padConfirm=false;};
  private readonly inputTick=()=>{
    const win=this.doc.defaultView;if(!win||this.timer===undefined)return;
    if(this.doc.hasFocus()&&this.dialogue.hidden&&this.storyOverlay.hidden&&!this.doc.activeElement?.closest("input,textarea,select,[contenteditable=true]")){
      const pad=activeGamepad(win),x=pad?.axes[0]??0,y=pad?.axes[1]??0;
      const direction=[...this.held.values()].at(-1)??(pad?.buttons[12]?.pressed?"n":pad?.buttons[13]?.pressed?"s":pad?.buttons[14]?.pressed?"w":pad?.buttons[15]?.pressed?"e":Math.max(Math.abs(x),Math.abs(y))>.55?(Math.abs(x)>Math.abs(y)?x<0?"w":"e":y<0?"n":"s"):null);
      if(direction)this.step(direction);
      const confirm=!!pad?.buttons[0]?.pressed;if(confirm&&!this.padConfirm)this.interact();this.padConfirm=confirm;
    }
    this.inputFrame=win.requestAnimationFrame(this.inputTick);
  };
  private nextChat = 0;
  private nextInteract = 0;
  private activeGroundPlace: Place | null = null;
  private timer: number | undefined;
  private animationTimer: number | undefined;
  private resizeObserver: ResizeObserver | null = null;
  private stopAwakening: (() => void) | null = null;
  private stopReveal: (() => void) | null = null;
  private awakeningCompleted = false;
  private revealStarted = false;
  private readonly onResize = () => this.updateCamera();

  constructor(private readonly doc: Document, private readonly language: DungeonTownLocale,
    private readonly send: (command: TownPresenceCommand) => boolean | void,
    private readonly icon: (species: number) => string | null,
    private readonly enter: (place: Place) => void,
    private readonly openGround: () => void = () => {},
    private readonly onStoryProgress: (stageIndex:number) => void = () => {},
    private readonly accountCampaign = false) {
    this.words = WORDS[language];
    const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string) => {
      const el = doc.createElement(tag);
      el.className = className;
      return el;
    };
    if (!doc.getElementById("mondria-town-plaza-style")) {
      const style = make("style", "");
      style.id = "mondria-town-plaza-style";
      style.textContent = STYLE;
      doc.head.append(style);
    }
    this.element = make("div", "md-plaza");
    this.map = make("div", "md-plaza__map");
    this.map.tabIndex = 0;
    this.map.setAttribute("role", "group");
    this.map.setAttribute("aria-label", this.words.label);
    this.canvas = make("canvas", "");
    this.canvas.width = 36 * 16;
    this.canvas.height = 22 * 16;
    this.stage = make("div", "md-plaza__stage");
    this.stage.append(this.canvas);
    this.map.append(this.stage);
    for (const { place } of ENTRANCES) {
      if (accountCampaign && place !== "base" && place !== "expeditions") continue;
      const door = make("button", "md-plaza__door");
      door.type = "button";
      door.textContent = DUNGEON_TOWN_PLACES.find(entry => entry.id === place)?.label[language] ?? place;
      door.hidden = true;
      door.addEventListener("click", () => this.enter(place));
      this.doors.set(place, door);
      this.stage.append(door);
    }
    this.map.addEventListener("pointerdown", event => {
      if (event.target === this.canvas) this.map.focus({ preventScroll: true });
    });

    const controls = make("div", "md-plaza__controls");
    const guide = make("span", "");
    guide.textContent = this.words.guide;
    this.status = make("span", "");
    this.status.setAttribute("role", "status");
    controls.append(guide);
    for (const [direction, arrow] of [["w", "←"], ["n", "↑"], ["s", "↓"], ["e", "→"]] as const) {
      const button = make("button", "");
      button.type = "button";
      button.textContent = arrow;
      button.addEventListener("pointerdown",event=>{if(event.button!==0)return;event.preventDefault();button.setPointerCapture(event.pointerId);this.held.set("pointer:"+event.pointerId,direction);this.map.focus({preventScroll:true});this.step(direction);});
      button.addEventListener("lostpointercapture",event=>this.held.delete("pointer:"+event.pointerId));
      button.addEventListener("click",event=>{if(event.detail===0)this.step(direction);});
      controls.append(button);
    }
    this.interactButton = make("button", "");
    this.interactButton.type = "button";
    this.interactButton.textContent = this.words.interact;
    this.interactButton.addEventListener("click", () => this.interact());
    controls.append(this.interactButton);
    this.storyButton = make("button", "md-plaza__story-open");
    this.storyButton.type = "button";
    this.storyButton.textContent = language === "es" ? "Historia" : language === "pt-BR" ? "História" : "Story";
    this.storyButton.disabled = true;
    this.storyButton.hidden = accountCampaign;
    this.storyButton.addEventListener("click", () => this.openStory());
    controls.append(this.storyButton);
    controls.append(this.status);

    this.log = make("ul", "md-plaza__chat");
    this.log.setAttribute("role", "log");
    this.log.setAttribute("aria-label", this.words.chat);
    const chatForm = make("form", "md-plaza__form");
    this.input = make("input", "");
    this.input.maxLength = 160;
    this.input.placeholder = this.words.chat;
    this.input.setAttribute("aria-label", this.words.chat);
    this.chatButton = make("button", "");
    this.chatButton.type = "submit";
    this.chatButton.textContent = this.words.send;
    chatForm.append(this.input, this.chatButton);
    chatForm.addEventListener("submit", event => {
      event.preventDefault();
      const message = this.input.value.trim();
      if (this.self === null || !message || Date.now() < this.nextChat) return;
      this.nextChat = Date.now() + 1_050;
      this.send({ action: "chat", message });
      this.input.value = "";
    });
    this.dialogue = make("aside", "md-plaza__dialog");
    this.dialogue.setAttribute("role", "dialog");
    this.dialogue.setAttribute("aria-label", this.words.interact);
    this.dialogue.hidden = true;
    this.dialogueTitle = make("h3", "");
    this.dialogueBody = make("p", "");
    this.friendShopList = make("div", "");
    this.friendShopList.style.cssText="max-height:36vh;overflow-y:auto";
    this.friendShopList.hidden=true;
    const actions = make("div", "md-plaza__dialog-actions");
    this.dialogueAction = make("button", "");
    this.dialogueAction.type = "button";
    this.dialogueAction.addEventListener("click", () => {
      const place = this.activeGroundPlace;
      if(this.accountCampaign&&this.linkShopActive){this.send({action:"leader-link-shop"});return;}
      if(this.accountCampaign&&this.friendClubActive){this.send({action:"friend-area-shop"});return;}
      this.hideInteraction();
      if (place) this.enter(place);
    });
    this.groundEntryAction = make("button", "md-plaza__ground-entry");
    this.groundEntryAction.type = "button";
    this.groundEntryAction.hidden = true;
    this.groundEntryAction.textContent = language === "es" ? "Entrar al campamento PMDO" :
      language === "pt-BR" ? "Entrar no acampamento PMDO" : "Enter PMDO camp";
    this.groundEntryAction.addEventListener("click", () => {
      if (this.activeGroundPlace !== "base") return;
      this.hideInteraction();
      this.send({ action: "enter-ground" });
    });
    const close = make("button", "md-plaza__dialog-close");
    close.type = "button";
    close.textContent = "✕";
    close.setAttribute("aria-label", language === "es" ? "Cerrar diálogo" :
      language === "en" ? "Close dialogue" : "Fechar diálogo");
    close.addEventListener("click", () => this.hideInteraction());
    actions.append(this.dialogueAction, this.groundEntryAction, close);
    this.dialogue.append(this.dialogueTitle, this.dialogueBody, this.friendShopList, actions);
    this.storyOverlay = make("section", "md-plaza__story");
    this.storyOverlay.hidden = true;
    this.storyOverlay.setAttribute("role", "dialog");
    this.storyOverlay.setAttribute("aria-label", language === "es" ? "Escena de historia" : "Story scene");
    this.storyTitle = make("h3", "");
    this.storyBody = make("p", "");
    const storyActions = make("div", "md-plaza__story-actions");
    this.storyNext = make("button", "");
    this.storyNext.type = "button";
    this.storyNext.dataset.townGamepad = "advance";
    this.storyNext.addEventListener("click", () => this.advanceStory());
    const storyClose = make("button", "");
    storyClose.type = "button";
    storyClose.dataset.townGamepad = "back";
    storyClose.textContent = language === "es" ? "Cerrar" : language === "pt-BR" ? "Fechar" : "Close";
    storyClose.addEventListener("click", () => this.closeStory());
    storyActions.append(this.storyNext, storyClose);
    this.storyOverlay.append(this.storyTitle, this.storyBody, storyActions);
    this.element.append(this.map, controls, this.log, chatForm, this.dialogue, this.storyOverlay);
    this.setStatus(this.words.connecting);
  }

  public start(): void {
    const window = this.doc.defaultView;
    if (!window) return;
    this.updateCamera();
    if (this.timer !== undefined) return;
    if (!this.accountCampaign) this.stopAwakening = mountAwakeningIntro(this.doc, this.element, this.language, () => {
      this.awakeningCompleted = true;
      this.revealHeroWhenReady();
    });
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keyup",this.releaseKey);window.addEventListener("blur",this.releaseInput);
    if (window.ResizeObserver) {
      this.resizeObserver = new window.ResizeObserver(this.onResize);
      this.resizeObserver.observe(this.map);
    }
    this.timer = window.setInterval(() => {
      if (this.self !== null && Date.now() - this.lastHeard > 15_000) this.reset();
      this.send({ action: this.self === null ? "join" : "ping" });
    }, 6_000);
    this.animationTimer = window.setInterval(() => this.animateActors(), 50);
    this.inputFrame=window.requestAnimationFrame(this.inputTick);
    this.send({ action: "join" });
  }

  public stop(): void {
    this.stopAwakening?.();
    this.stopAwakening = null;
    this.stopReveal?.();
    this.stopReveal = null;
    if (this.timer === undefined) return;
    this.doc.defaultView?.removeEventListener("resize", this.onResize);
    this.doc.defaultView?.removeEventListener("keyup",this.releaseKey);this.doc.defaultView?.removeEventListener("blur",this.releaseInput);
    if(this.inputFrame!==undefined)this.doc.defaultView?.cancelAnimationFrame(this.inputFrame);this.inputFrame=undefined;this.releaseInput();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.doc.defaultView?.clearInterval(this.timer);
    this.timer = undefined;
    this.doc.defaultView?.clearInterval(this.animationTimer);
    this.animationTimer = undefined;
    this.send({ action: "leave" });
    this.reset();
  }

  public key(event: KeyboardEvent): boolean {
    if (this.timer === undefined || event.altKey || event.ctrlKey || event.metaKey) return false;
    if (this.element.querySelector(".md-awakening,.md-reveal")) return false;
    const target = event.target as Element | null;
    if (target?.closest?.("input,textarea,select,[contenteditable=true],.md-town__panel")) return false;
    // Dialogue owns input while the cinematic overlay is open.
    if (!this.storyOverlay.hidden) {
      if (event.code === "Escape" || event.code === "KeyE") this.closeStory();
      else if ((event.code === "Enter" || event.code === "Space") && !event.repeat)
        this.advanceStory();
      return true;
    }
    if (!this.dialogue.hidden && Object.hasOwn(KEYS, event.code)) return true;
    if (Object.hasOwn(KEYS, event.code)) {
      const direction=KEYS[event.code as keyof typeof KEYS];
      if(!event.repeat&&!this.held.has(event.code)){this.held.set(event.code,direction);this.step(direction);}
      return true;
    }
    if (event.code === "KeyE" && !event.repeat) {
      if (this.dialogue.hidden) this.interact();
      else this.hideInteraction();
      return true;
    }
    const self = this.self === null ? undefined : this.actors.get(this.self)?.avatar;
    if (event.key === "Enter" && self && target === this.map) {
      this.interact();
      return true;
    }
    return false;
  }

  private revealHeroWhenReady(): void {
    if (!this.awakeningCompleted || this.revealStarted || this.self === null) return;
    const hero = this.actors.get(this.self)?.avatar;
    if (!hero) return;
    this.revealStarted = true;
    this.stopReveal = mountAwakeningReveal(this.doc, this.element, this.language,
      { name: hero.name, species: hero.species }, this.icon(hero.species));
  }

  public receive(value: unknown): boolean {
    if (!value || typeof value !== "object" || !("kind" in value) || value.kind !== "town-presence") return false;
    if (this.timer === undefined) return true;
    const data = value as Record<string, unknown>;
    if (data.version !== 1) return true;
    this.lastHeard = Date.now();
    if (data.action === "story-prerequisite" &&
        data.sceneId === "caterpie-reunion") {
      this.reset();
      this.setStatus(this.language === "es" ?
        "Primero termina la reunión con Butterfree y Caterpie." :
        this.language === "pt-BR" ?
          "Conclua primeiro a reunião com Butterfree e Caterpie." :
          "Finish Butterfree and Caterpie's reunion before entering the shared town.");
      return true;
    }
    if (data.action === "story-prerequisite" && data.stageId === "tiny-woods") {
      this.reset();
      this.setStatus(this.language === "es" ?
        "Primero debes rescatar a Caterpie en Bosque Menudo." :
        this.language === "pt-BR" ?
          "Primeiro resgate Caterpie na Floresta Pequena." :
          "Rescue Caterpie in Tiny Woods before entering the shared town.");
      return true;
    }
    if (data.action === "story-progress" &&
        Number.isInteger(data.unlockedStageIndex) &&
        typeof data.unlockedStageIndex === "number" &&
        data.unlockedStageIndex >= 0 && data.unlockedStageIndex <= 19 &&
        (data.completed === undefined ||
          data.completed === (data.unlockedStageIndex === 19))) {
      const previous = this.storyCheckpoint;
      this.storyCheckpoint = data.unlockedStageIndex;
      this.storyButton.disabled = false;
      this.onStoryProgress(data.unlockedStageIndex);
      // A new server-cleared chapter can present its next scene immediately.
      // Initial joins remain opt-in to avoid replaying old scenes on every login.
      if (previous !== null && data.unlockedStageIndex > previous)
        this.openStory();
      return true;
    }
    if (data.action === "welcome" && typeof data.self === "number" &&
        Array.isArray(data.terrain) && (
          data.terrain.length === 22 &&
          data.terrain.every(row => typeof row === "string" && /^[.#=~BSPMDE]{36}$/.test(row)) ||
          data.terrain.length === 90 &&
          data.terrain.every(row => typeof row === "string" && /^[.#]{120}$/.test(row))
        ) &&
        Array.isArray(data.avatars) && data.avatars.length <= 64 && data.avatars.every(isAvatar) &&
        data.avatars.some(avatar => avatar.id === data.self)) {
      this.clearActors();
      this.self = data.self;
      this.columns = (data.terrain as string[])[0]?.length ?? 36;
      this.rows = (data.terrain as string[]).length;
      this.serverTerrain = data.terrain as string[];
      const source=this.doc.createElement("canvas");this.townMapSource=null;this.townMapPaintKey="";
      const terrain=this.serverTerrain;
      paintTownPlaza(source, terrain,()=>{if(this.serverTerrain===terrain){this.townMapSource=source;this.townMapPaintKey="";this.refreshTownMap();}});
      const entrances = this.columns === 120 ? ENTRANCES : LEGACY_ENTRANCES;
      for (const { place, x, y } of entrances) {
        const door = this.doors.get(place);
        if (door) {
          this.position(door, x, y);
          door.hidden = false;
        }
      }
      for (const avatar of data.avatars) this.drawAvatar(avatar);
      this.revealHeroWhenReady();
      this.updateCamera();
      this.updateNearbyDoors();
      this.animateActors();
      this.refreshCount();
    } else if (data.action === "reset" || data.action === "unavailable") {
      this.reset();
      if (data.action === "unavailable") this.setStatus(this.words.unavailable);
    } else if (this.self !== null) {
      if (data.action === "avatar" && isAvatar(data.avatar)) {
        this.drawAvatar(data.avatar);
        this.refreshCount();
      } else if (data.action === "leave" && typeof data.id === "number") {
        this.actors.get(data.id)?.node.remove();
        this.actors.delete(data.id);
        this.refreshCount();
      } else if (data.action === "chat" && typeof data.name === "string" &&
          typeof data.message === "string" && data.message.length <= 160) {
        const line = this.doc.createElement("li");
        line.textContent = data.name + ": " + data.message;
        this.log.append(line);
        if (this.log.childElementCount > 30) this.log.firstElementChild?.remove();
        this.log.scrollTop = this.log.scrollHeight;
      } else if (data.action === "ground-entry" &&
          ["base_camp", "base_camp_2", "guild_path", "post_office"].includes(String(data.mapId))) {
        this.openGround();
      } else if (data.action === "expedition-entry") {
        // The north passage opens the existing expedition selection. Its
        // availability and stages remain governed by the expedition system.
        this.enter("expeditions");
      } else if (data.action === "leader-link-shop") {
        this.showLeaderLinkShop(data.shop);
      } else if (data.action === "friend-area-shop") {
        this.showFriendAreaShop(data.shop);
      } else if (data.action === "interaction") {
        const interaction = parseTownGroundInteraction(data.interaction);
        if (interaction) this.showInteraction(interaction,data.friendAreas);
      }
    }
    return true;
  }

  private reset(): void {
    this.releaseInput();this.lastMove=-Infinity;
    this.closeStory(false);
    this.serverTerrain = [];this.townMapSource=null;this.townMapPaintKey="";
    this.storyCheckpoint = null;
    this.storyButton.disabled = true;
    this.self = null;
    this.hideInteraction(false);
    this.clearActors();
    this.log.replaceChildren();
    this.input.value = "";
    for (const door of this.doors.values()) door.hidden = true;
    this.setStatus(this.words.connecting);
  }

  private setStatus(text: string): void {
    if (this.status.textContent !== text) this.status.textContent = text;
    this.input.disabled = this.self === null;
    this.chatButton.disabled = this.self === null;
    this.interactButton.disabled = this.self === null;
  }

  private openStory(): void {
    if (this.storyCheckpoint === null || this.self === null) return;
    const scene = rescueStoryScene(this.storyCheckpoint);
    if (!scene) return;
    this.hideInteraction(false);
    this.storyActive = scene;
    this.storyLineIndex = 0;
    this.storyTitle.textContent = scene.speaker;
    this.releaseInput();this.storyOverlay.hidden = false;
    this.showStoryActor(scene);
    this.showStoryLine();
  }

  private showStoryLine(): void {
    const scene = this.storyActive;
    if (!scene) return;
    this.storyBody.textContent = rescueStorySceneLine(scene, this.storyLineIndex) ?? "";
    if (this.storyActor) this.storyActor.dataset.speaking = String(this.storyLineIndex);
    this.storyNext.textContent = this.storyLineIndex === scene.lines.length - 1
      ? (this.language === "es" ? "Finalizar" : this.language === "pt-BR" ? "Concluir" : "Finish")
      : (this.language === "es" ? "Continuar" : "Continue");
    this.storyNext.focus({ preventScroll: true });
  }

  private advanceStory(): void {
    if (!this.storyActive) return;
    if (++this.storyLineIndex >= this.storyActive.lines.length) {
      this.closeStory();
      return;
    }
    this.showStoryLine();
  }

  private showStoryActor(scene: RescueStoryScene): void {
    this.storyActor?.remove();
    this.storyActor = null;
    const token = ++this.storyActorToken;
    if (scene.speciesId === null || this.self === null || !this.serverTerrain.length) return;
    const player = this.actors.get(this.self)?.avatar;
    if (!player) return;
    const occupied = [...this.actors.values()].map(actor => ({
      x: actor.avatar.x, y: actor.avatar.y,
    }));
    const blocking = rescueStoryBlocking(this.serverTerrain, player, occupied);
    if (!blocking) return;
    const actor = this.doc.createElement("div");
    actor.className = "md-plaza__story-actor";
    actor.setAttribute("aria-hidden", "true");
    const source = this.icon(scene.speciesId);
    if (source) {
      const image = this.doc.createElement("img");
      image.src = source;
      image.alt = "";
      image.addEventListener("error", () => actor.remove());
      actor.append(image);
    } else return;
    const label = this.doc.createElement("span");
    label.className = "md-plaza__story-actor-name";
    label.textContent = scene.speaker;
    actor.append(label);
    this.position(actor, blocking.arrival.x, blocking.arrival.y);
    this.stage.append(actor);
    this.storyActor = actor;
    // Move only the cosmetic scene actor; neither terrain nor server state changes.
    this.doc.defaultView?.requestAnimationFrame(() => {
      if (token !== this.storyActorToken || this.storyActor !== actor) return;
      this.position(actor, blocking.speaking.x, blocking.speaking.y);
    });
  }

  private closeStory(focus = true): void {
    ++this.storyActorToken;
    this.storyActor?.remove();
    this.storyActor = null;
    this.storyOverlay.hidden = true;
    this.storyActive = null;
    this.storyLineIndex = 0;
    if (focus && this.storyButton.isConnected) this.storyButton.focus({ preventScroll: true });
  }

  private interact(): void {
    const now = Date.now();
    if (this.self === null || now < this.nextInteract) return;
    this.nextInteract = now + 400;
    this.send({ action: "interact" });
  }

  private showInteraction(value: GroundInteraction,friendAreas?:unknown): void {
    const dialogue = townGroundDialogue(this.language, value);
    this.activeGroundPlace = dialogue.place;
    this.dialogueTitle.textContent = dialogue.title;
    this.friendShopList.replaceChildren();this.friendShopList.hidden=true;
    const isFriendClub=this.accountCampaign&&value.kind==="npc"&&value.id==="wigglytuff";
    this.friendClubActive=isFriendClub;
    this.linkShopActive=this.accountCampaign&&value.kind==="npc"&&value.id==="gulpin";
    const shopOpen=isFriendClub&&!!friendAreas&&typeof friendAreas==="object"&&"shopOpen" in friendAreas&&friendAreas.shopOpen===true;
    this.dialogueBody.textContent = isFriendClub?(shopOpen?this.friendText("Consulta las zonas disponibles y las que ya posees.","Browse available and owned Friend Areas.","Veja as áreas disponíveis e adquiridas."):friendAreaStatus(this.language,friendAreas)):dialogue.body;
    this.dialogueBody.style.whiteSpace=isFriendClub?"pre-line":"";
    this.dialogueAction.textContent = this.linkShopActive?this.friendText("Enlazar movimientos","Link moves","Ligar golpes"):dialogue.action;
    // Do not offer a button to an unrelated page for services not implemented yet.
    this.dialogueAction.hidden = !this.linkShopActive && !shopOpen && (dialogue.place === null ||
      (this.accountCampaign && dialogue.place !== "base" && dialogue.place !== "expeditions"));
    this.groundEntryAction.hidden = this.accountCampaign || dialogue.place !== "base";
    this.releaseInput();this.dialogue.hidden = false;
    if (!this.dialogueAction.hidden) this.dialogueAction.focus({ preventScroll: true });
  }

  private friendText(es:string,en:string,pt:string):string{return this.language==="es"?es:this.language==="pt-BR"?pt:en;}

  private showLeaderLinkShop(raw:unknown):void{
    if(!this.accountCampaign||this.dialogue.hidden||!this.linkShopActive||!raw||typeof raw!=="object")return;
    const v=raw as Record<string,unknown>,money=v.money,revision=v.revision,mask=v.mask,price=v.price;
    const role=v.role??"hero";if(role!=="hero"&&role!=="companion")return;
    if(typeof money!=="number"||!Number.isInteger(money)||money<0||money>99999||typeof revision!=="number"||!Number.isInteger(revision)||revision<0||revision>=1999999998||typeof mask!=="number"||!Number.isInteger(mask)||mask<0||mask>14||(mask&1)!==0||price!==150||!Array.isArray(v.moves)||v.moves.length>4||!Array.isArray(v.allowedMasks)||v.allowedMasks.length>8)return;
    const moves=v.moves as {id:number;name:string}[];
    if(moves.some(m=>!m||!Number.isInteger(m.id)||m.id<1||m.id>412||typeof m.name!=="string"||m.name.length>80)||new Set(moves.map(m=>m.id)).size!==moves.length)return;
    const allowed=v.allowedMasks as number[];
    if(allowed.some(m=>!Number.isInteger(m)||m<0||m>14||(m&1)!==0||(m>>moves.length)!==0)||new Set(allowed).size!==allowed.length)return;
    const t=(a:string,b:string,c:string)=>this.friendText(a,b,c);
    this.friendShopList.replaceChildren();this.friendShopList.hidden=false;this.dialogueAction.hidden=true;
    for(const member of ["hero","companion"] as const){
      const select=this.doc.createElement("button");select.type="button";select.textContent=(member===role?"★ ":"")+(member==="hero"?t("Protagonista","Leader","Líder"):t("Compañero","Partner","Parceiro"));
      select.disabled=member===role;
      select.addEventListener("click",()=>{if(this.send({action:"leader-link-shop",role:member})!==false)for(const row of this.friendShopList.querySelectorAll("button"))row.disabled=true;});
      this.friendShopList.append(select);
    }
    if(v.outcome==="locked"){this.dialogueBody.textContent=t("Servicio disponible después de la introducción de Monte Acero.","Service available after the Mt. Steel introduction.","Serviço disponível após a introdução do Monte Aço.");return;}
    if(!allowed.includes(mask))return;
    const status=v.outcome==="updated"?t("Movimientos actualizados.","Moves updated.","Golpes atualizados."):v.outcome==="stale"?t("Los datos cambiaron. Selecciona de nuevo.","Data changed. Select again.","Os dados mudaram. Escolha novamente."):v.outcome==="insufficient"?t("Poké insuficientes.","Not enough Poké.","Poké insuficientes."):"";
    this.dialogueBody.textContent=[status,money+" Poké",t("Selecciona una combinación. Añadir enlaces cuesta 150 Poké; quitar enlaces es gratis.","Choose a combination. Adding links costs 150 Poké; removing links is free.","Escolha uma combinação. Adicionar ligações custa 150 Poké; removê-las é grátis.")].filter(Boolean).join("\n");
    this.dialogueBody.style.whiteSpace="pre-line";
    for(const next of allowed){
      const b=this.doc.createElement("button");b.type="button";b.style.cssText="display:block;width:100%;margin:4px 0";
      const description=moves.map((m,i)=>(i===0?"":next&(1<<i)?" + ":" / ")+m.name).join("");
      const cost=(next&~mask)!==0?150:0;
      b.textContent=(next===mask?"★ ":"")+description+" · "+cost+" Poké";
      b.disabled=next===mask||cost>money;
      b.addEventListener("click",()=>{if(this.send({action:"leader-link-edit",role,mask:next,expectedRevision:revision})!==false){for(const row of this.friendShopList.querySelectorAll("button"))row.disabled=true;}});
      this.friendShopList.append(b);
    }
    this.friendShopList.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({preventScroll:true});
  }

  private showFriendAreaShop(raw:unknown):void{
    if(!this.accountCampaign||this.dialogue.hidden||!this.friendClubActive)return;
    const shop=parseFriendAreaShop(raw);
    if(!shop)return;
    const t=(a:string,b:string,c:string)=>this.friendText(a,b,c);
    this.friendShopList.replaceChildren();
    this.friendShopList.hidden=false;
    this.dialogueAction.hidden=true;
    const status=shop.outcome==="purchased"?t("Zona adquirida.","Area purchased.","Área adquirida."):
      shop.outcome==="insufficient"?t("No tienes suficientes Poké.","Not enough Poké.","Poké insuficientes."):
      shop.outcome==="locked"?t("Servicio bloqueado.","Service locked.","Serviço bloqueado."):"";
    this.dialogueBody.textContent=[status,shop.money+" Poké",...shop.areas.areas.map(a=>a.name+" · "+a.occupied+"/"+a.capacity)].filter(Boolean).join("\n");
    this.dialogueBody.style.whiteSpace="pre-line";
    for(const area of shop.available){
      const b=this.doc.createElement("button");b.type="button";b.style.cssText="display:block;width:100%;margin:4px 0";b.textContent=area.name+" · "+area.price+" Poké";
      b.disabled=area.price>shop.money;
      b.addEventListener("click",()=>{if(this.send({action:"friend-area-buy",areaId:area.id})!==false)b.disabled=true;});
      this.friendShopList.append(b);
    }
    this.friendShopList.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({preventScroll:true});
  }

  private hideInteraction(focus = true): void {
    this.activeGroundPlace = null;
    this.friendClubActive=false;
    this.linkShopActive=false;
    this.friendShopList.replaceChildren();this.friendShopList.hidden=true;
    this.dialogue.hidden = true;
    if (focus && this.map.isConnected) this.map.focus({ preventScroll: true });
  }

  private refreshCount(): void {
    const realPlayers = [...this.actors.values()].filter(actor => !actor.avatar.npc).length;
    this.setStatus(String(realPlayers) + " " + this.words.online);
  }

  private step(direction: Direction): void {
    const now = Date.now();
    if (this.self === null || !this.dialogue.hidden || !this.storyOverlay.hidden ||
        this.element.querySelector(".md-awakening,.md-reveal") || now - this.lastMove < 150) return;
    if(this.send({ action: "move", direction })!==false)this.lastMove=now;
  }

  private clearActors(): void {
    for (const { node } of this.actors.values()) node.remove();
    this.actors.clear();
  }

  private position(node: HTMLElement, x: number, y: number): void {
    node.style.left = ((x + 0.5) / this.columns * 100) + "%";
    node.style.top = ((y + 0.5) / this.rows * 100) + "%";
  }

  private updateCamera(): void {
    const width = this.map.clientWidth, height = this.map.clientHeight;
    if (!width || !height) return;
    const tileSize = this.columns === 120 ? 8 : 16;
    const nativeWidth = this.columns * tileSize;
    const nativeHeight = this.rows * tileSize;
    // Show more of the world at full-screen, preserving the source pixel grid.
    // Small legacy maps still cover the viewport instead of showing empty edges.
    const zoom = rescueWorldCameraZoom(width, height, tileSize, nativeWidth, nativeHeight,0.55);
    this.stage.style.setProperty("--town-zoom",String(zoom));
    const worldWidth = Math.round(nativeWidth * zoom);
    const worldHeight = Math.round(nativeHeight * zoom);
    this.stage.style.width = worldWidth + "px";
    this.stage.style.height = worldHeight + "px";
    const own = this.self === null ? null : this.actors.get(this.self)?.avatar;
    const centerX = own ? (own.x + 0.5) / this.columns * worldWidth : worldWidth / 2;
    const centerY = own ? (own.y + 0.5) / this.rows * worldHeight : worldHeight / 2;
    const left = rescueWorldCameraOffset(width, worldWidth, centerX);
    const top = rescueWorldCameraOffset(height, worldHeight, centerY);
    this.stage.style.transform = `translate3d(${Math.round(left)}px,${Math.round(top)}px,0)`;
  }

  private updateNearbyDoors(): void {
    const own = this.self === null ? null : this.actors.get(this.self)?.avatar;
    const entrances = this.columns === 120 ? ENTRANCES : LEGACY_ENTRANCES;
    for (const { place, x, y } of entrances) {
      const door = this.doors.get(place);
      if (door) door.hidden = !own || Math.abs(own.x - x) + Math.abs(own.y - y) > 5;
    }
  }

  private drawAvatar(avatar: Avatar): void {
    let actor = this.actors.get(avatar.id);
    if (!actor) {
      const node = this.doc.createElement("div");
      node.className = "md-plaza__actor";
      node.dataset.self = String(avatar.id === this.self);
      node.dataset.npc = String(avatar.npc === true);
      const name = pokemonOverworldNameplate(this.doc, avatar, avatar.id === this.self);
      const fallback = this.doc.createElement("div");
      const src = this.icon(avatar.species);
      if (src) {
        const image = this.doc.createElement("img");
        image.alt = "";
        image.src = src;
        image.addEventListener("error", () => { fallback.textContent = "◆"; });
        fallback.append(image);
      } else {
        fallback.textContent = "◆";
      }
      const sprite = this.doc.createElement("canvas");
      sprite.width = sprite.height = TOWN_ACTOR_CANVAS_SIZE;
      sprite.hidden = true;
      sprite.setAttribute("aria-hidden", "true");
      node.append(name, fallback, sprite);
      node.addEventListener("animationend", () => { node.dataset.walking = "false"; });
      this.stage.append(node);
      actor = { node, sprite, fallback, avatar, movedAt: 0, walkStartedAt: 0 };
      this.actors.set(avatar.id, actor);
    } else if (actor.avatar.x !== avatar.x || actor.avatar.y !== avatar.y) {
      const now = Date.now();
      if (now - actor.movedAt > 210) actor.walkStartedAt = now;
      actor.movedAt = now;
      actor.node.dataset.walking = "true";
    }
    updatePokemonOverworldNameplate(actor.node.querySelector<HTMLElement>(".md-overworld-nameplate")!,
      avatar, avatar.id === this.self);
    actor.avatar = avatar;
    actor.node.dataset.npc = String(avatar.npc === true);
    actor.node.dataset.facing = avatar.facing;
    this.position(actor.node, avatar.x, avatar.y);
    actor.node.style.zIndex=String(10+avatar.y);
    if (avatar.id === this.self) {
      this.updateCamera();
      this.updateNearbyDoors();
    }
  }

  private refreshTownMap():void{
    const source=this.townMapSource;if(!source||!source.width||!source.height)return;
    const filter=currentGraphicsFilter(),key=[filter,graphicsRevision(),remasteredMapRevision()].join(":");
    if(key===this.townMapPaintKey)return;
    const ctx=this.canvas.getContext("2d");if(!ctx)return;
    prepareTownCanvas(ctx,source.width,source.height,filter);
    ctx.clearRect(0,0,source.width,source.height);
    drawRemasteredMap(ctx,source,0,0,source.width,source.height,0,0,source.width,source.height);
    this.townMapPaintKey=key;
  }
  private animateActors(): void {
    this.refreshTownMap();
    if (!this.actors.size || this.doc.hidden) return;
    const filter=currentGraphicsFilter();
    const followers = dungeonPmdActorCache(this.doc);
    const local = dungeonActorSpriteCache(this.doc);
    const now = Date.now();
    const reduced = this.doc.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const { avatar, sprite, fallback, movedAt, walkStartedAt } of this.actors.values()) {
      const { motion, elapsed } = townActorMotion(now, movedAt, walkStartedAt, reduced);
      const facing = FACING[avatar.facing];
      const frame = local.frame(avatar.species, motion, facing, elapsed, true) ??
        followers.frame(avatar.species, motion, facing, elapsed) ??
        local.frame(avatar.species, motion, facing, elapsed);
      const ctx = frame ? sprite.getContext("2d") : null;
      if (!frame || !ctx) {
        sprite.hidden = true;
        fallback.hidden = false;
        continue;
      }
      const layout = townActorFrameLayout(frame.width, frame.height);
      const scale=prepareRemasteredCanvas(ctx,TOWN_ACTOR_CANVAS_SIZE,TOWN_ACTOR_CANVAS_SIZE,filter);
      ctx.clearRect(0, 0, TOWN_ACTOR_CANVAS_SIZE, TOWN_ACTOR_CANVAS_SIZE);
      ctx.imageSmoothingEnabled = false;
      drawRemasteredActor(ctx,scale,frame.image, frame.sourceX, frame.sourceY,
        frame.width, frame.height, layout.x, layout.y, layout.width, layout.height);
      sprite.hidden = false;
      fallback.hidden = true;
    }
  }
}

function isAvatar(value: unknown): value is Avatar {
  if (!value || typeof value !== "object") return false;
  const avatar = value as Partial<Avatar>;
  return typeof avatar.id === "number" && Number.isSafeInteger(avatar.id) &&
    typeof avatar.name === "string" && avatar.name.length <= 64 &&
    typeof avatar.species === "number" && Number.isSafeInteger(avatar.species) && avatar.species > 0 &&
    typeof avatar.x === "number" && Number.isInteger(avatar.x) && avatar.x >= 0 && avatar.x < 120 &&
    typeof avatar.y === "number" && Number.isInteger(avatar.y) && avatar.y >= 0 && avatar.y < 90 &&
    (avatar.facing === "n" || avatar.facing === "e" || avatar.facing === "s" || avatar.facing === "w") &&
    (avatar.npc === undefined || avatar.npc === true) &&
    (avatar.level === undefined || Number.isInteger(avatar.level) &&
      avatar.level >= 1 && avatar.level <= 100);
}
