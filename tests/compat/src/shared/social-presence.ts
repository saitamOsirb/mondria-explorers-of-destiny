import type { IncomingMessage } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { WebSocket } from "ws";
import { accountCookie, allowedBrowserOrigin, PLATFORM_COOKIE_NAME } from "./platform-account.js";

export const presenceGames = ["arena","explorers","cards","wildfront"] as const;
export type PresenceGame = typeof presenceGames[number];
export function presenceKey(game: PresenceGame): string | null {
  const key=process.env["MONDRIA_PRESENCE_KEY_"+game.toUpperCase()]?.trim();
  return key && /^[a-zA-Z0-9_-]{32,256}$/.test(key) ? key : null;
}
export function authorizePresencePeer(request: IncomingMessage): PresenceGame | null {
  const game=presenceGames.find(value=>value===request.headers["x-mondria-game"]);
  const actual=request.headers["x-mondria-presence-key"];
  if(!game||typeof actual!=="string"||!accountCookie(request)||!allowedBrowserOrigin(request))return null;
  const expected=presenceKey(game);
  if(!expected)return null;
  const a=Buffer.from(actual),b=Buffer.from(expected);
  return a.length===b.length&&timingSafeEqual(a,b)?game:null;
}
export function presenceEndpoint(value:string):URL|null{
  try{
    const url=new URL(value);
    if(url.username||url.password||url.search||url.hash)return null;
    if(url.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(url.hostname))url.protocol="ws:";
    else if(url.protocol==="https:")url.protocol="wss:";
    else return null;
    url.pathname="/internal/social-presence";return url;
  }catch{return null;}
}

/** Observational side channel; never blocks game admission. */
export function reportGamePresence(game:PresenceGame, request:IncomingMessage, owner:WebSocket):void{
  const key=presenceKey(game),token=accountCookie(request),origin=request.headers.origin;
  const endpoint=presenceEndpoint(process.env.MONDRIA_PLATFORM_INTERNAL_URL??"http://127.0.0.1:4004");
  if(!key||!token||typeof origin!=="string"||!endpoint||owner.readyState!==WebSocket.OPEN)return;
  let peer:WebSocket|null=null, retry:ReturnType<typeof setTimeout>|undefined, stopped=false, delay=1000;
  function stop():void{
    stopped=true;clearTimeout(retry);
    const previous=peer;peer=null;previous?.terminate();
  }
  owner.once("close",stop);
  function connect():void{
    if(stopped||owner.readyState!==WebSocket.OPEN)return;
    let socket:WebSocket;
    try{
      socket=new WebSocket(endpoint!,{headers:{Cookie:PLATFORM_COOKIE_NAME+"="+token,Origin:origin!,"X-Mondria-Game":game,"X-Mondria-Presence-Key":key!},handshakeTimeout:5000,perMessageDeflate:false,maxPayload:1024,followRedirects:false});
    }catch{schedule();return;}
    peer=socket;
    socket.on("error",()=>socket.terminate());
    socket.once("open",()=>{if(stopped||owner.readyState!==WebSocket.OPEN)socket.terminate();});
    socket.on("message",()=>socket.close(1008,"Unexpected message"));
    socket.once("close",code=>{
      if(peer!==socket)return;
      peer=null;
      if(code===4401){stop();return;}
      schedule();
    });
  }
  function schedule():void{
    if(stopped||owner.readyState!==WebSocket.OPEN)return;
    retry=setTimeout(connect,delay);retry.unref();delay=Math.min(delay*2,30000);
  }
  connect();
}
