import { randomUUID } from "node:crypto";
import { DungeonTownPresence } from "../expeditions/town/town-presence.js";
import type { TownSocket } from "../../../shared/dungeon-town-wire.js";
import { verifyPlatformAccount } from "../../../shared/platform-account.js";
import { reportGamePresence } from "../../../shared/social-presence.js";
import { WebSocketServer, WebSocket } from "ws";
import { AccountCampaignStore, campaignId, validCampaignIdentity, validRescueTeamName } from "./account-campaign-store.js";
import { ACCOUNT_RESCUE_STEPS, ACCOUNT_THUNDERWAVE_STEPS } from "./account-rescue-story.js";
import { decodeExplorersExpeditionCommand } from "../expeditions/expedition-wire.js";
export const CAMPAIGN_WS_PATH="/explorers-campaign";
export type CampaignDeletionChallenge={id:string;token:string;expiresAt:number};
export function matchesCampaignDeletion(challenge:CampaignDeletionChallenge|null,command:Record<string,unknown>,now=Date.now()):boolean{
 return challenge!==null&&now<challenge.expiresAt&&command.kind==="confirm-delete"&&Object.keys(command).length===4&&campaignId(command.id)&&campaignId(command.token)&&command.id===challenge.id&&command.token===challenge.token;
}
export function createAccountCampaignGateway(store:AccountCampaignStore|null){
 const plaza=new DungeonTownPresence();
 const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
 wss.on("connection",(socket,request)=>{
  let account:number|null=null,busy=true,selectedCampaign:string|null=null;
  let deleteChallenge:CampaignDeletionChallenge|null=null;
  const send=(value:unknown)=>{if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify(value));};
  let visitor:TownSocket|null=null;
  function leaveTown(){
   if(visitor)plaza.accept('{"version":1,"kind":"town-presence","action":"leave"}',{...visitor,live:()=>true});
   visitor=null;
  }
  socket.on("close",leaveTown);
  socket.on("error",()=>undefined);
  void verifyPlatformAccount(request).then(id=>{
   if(id===null){socket.close(1008,"account-session-required");return;}
   if(!store){socket.close(1013,"campaign-database-unavailable");return;}
   if(socket.readyState!==WebSocket.OPEN)return;
   account=id;busy=false;reportGamePresence("explorers",request,socket);send({kind:"ready"});
  }).catch(()=>socket.close(1011,"platform-unavailable"));
  socket.on("message",(raw,binary)=>{
   if(binary||busy||account===null||!store){socket.close(1008,"invalid-campaign-command");return;}
   let command:Record<string,unknown>;
   try{command=JSON.parse(raw.toString());if(!command||typeof command!=="object"||Array.isArray(command))throw Error();}catch{socket.close(1008,"invalid-command");return;}
   const {kind,requestId}=command;
   if(!campaignId(requestId)){socket.close(1008,"invalid-request-id");return;}
   const owner=account;busy=true;
   void (async()=>{
    if(await verifyPlatformAccount(request)!==owner){socket.close(1008,"account-session-ended");return;}
    if(socket.readyState!==WebSocket.OPEN)return;
    // Every command consumes any prior challenge; only a fresh, matching
    // confirmation on this authenticated socket may delete a save.
    const challenge=deleteChallenge;deleteChallenge=null;
    if(kind==="town"&&selectedCampaign&&Object.keys(command).length===3&&typeof command.command==="string"){
     const id=selectedCampaign;
     visitor??={owner:socket,playerId:owner,live:()=>socket.readyState===WebSocket.OPEN&&selectedCampaign===id,
      loadAvatar:()=>store.townAvatar(owner,id),send:event=>send({...event,kind:"town-presence",version:1})};
     plaza.accept(command.command,visitor);
     send({kind:"town-ack",requestId});return;
    }
    leaveTown();
    if(kind==="prepare-delete"&&selectedCampaign===null&&Object.keys(command).length===3&&campaignId(command.id)){
     const save=await store.select(owner,command.id);
     if(!save){send({kind:"error",requestId,error:"NOT_FOUND"});return;}
     deleteChallenge={id:save.id,token:randomUUID(),expiresAt:Date.now()+120000};
     send({kind:"delete-prepared",requestId,save,token:deleteChallenge.token});return;
    }
    if(kind==="confirm-delete"){
     if(selectedCampaign!==null||!matchesCampaignDeletion(challenge,command)||!campaignId(command.id)){
      send({kind:"error",requestId,error:"DELETE_CONFIRMATION_REQUIRED"});return;
     }
     const deleted=await store.deleteSave(owner,command.id);
     send({kind:"deleted",requestId,deleted});return;
    }
    if(kind==="list"&&Object.keys(command).length===2){selectedCampaign=null;send({kind:"list",requestId,saves:await store.list(owner)});return;}
    if(kind==="expedition"&&selectedCampaign&&typeof command.command==="string"){
     const parsed=decodeExplorersExpeditionCommand(command.command);
     if(parsed&&(parsed.action==="state"?Object.keys(command).length===3:Object.keys(command).length===4&&campaignId(command.runId))){
      const event=await store.expedition(owner,selectedCampaign,parsed,false,typeof command.runId==="string"?command.runId:undefined);
      send(event?{kind:"expedition",requestId,event}:{kind:"error",requestId,error:"NOT_FOUND"});return;
     }
    }
    if(kind==="revisit-expedition"&&Object.keys(command).length===4&&selectedCampaign&&campaignId(command.runId)&&(command.stage==="tiny-woods"||command.stage==="thunderwave-cave")){
     const event=await store.expedition(owner,selectedCampaign,{version:1,kind:"expedition",requestId,action:"state"},false,command.runId,false,command.stage);
     send(event?{kind:"expedition",requestId,event}:{kind:"error",requestId,error:"REVISIT_LOCKED"});return;
    }
    if(kind==="next-expedition"&&Object.keys(command).length===3&&selectedCampaign&&campaignId(command.runId)){
     const event=await store.expedition(owner,selectedCampaign,{version:1,kind:"expedition",requestId,action:"state"},false,command.runId,true);
     send(event?{kind:"expedition",requestId,event}:{kind:"error",requestId,error:"NEXT_RESCUE_LOCKED"});return;
    }
    if(kind==="retry-expedition"&&Object.keys(command).length===3&&selectedCampaign&&campaignId(command.runId)){
     const event=await store.expedition(owner,selectedCampaign,{version:1,kind:"expedition",requestId,action:"state"},true,command.runId);
     send(event?{kind:"expedition",requestId,event}:{kind:"error",requestId,error:"RETRY_REJECTED"});return;
    }
    if(kind==="name-team"&&selectedCampaign&&Object.keys(command).length===3&&validRescueTeamName(command.teamName)){
     const state=await store.nameTeam(owner,selectedCampaign,command.teamName);
     send(state?{kind:"team-named",requestId,...state}:{kind:"error",requestId,error:"TEAM_NAME_REJECTED"});return;
    }
    if(kind==="thunderwave-story"&&selectedCampaign&&
      (Object.keys(command).length===2||(Object.keys(command).length===3&&typeof command.expectedStep==="number"&&Number.isSafeInteger(command.expectedStep)&&command.expectedStep>=0&&command.expectedStep<ACCOUNT_THUNDERWAVE_STEPS))){
     const state=await store.thunderwaveStory(owner,selectedCampaign,typeof command.expectedStep==="number"?command.expectedStep:undefined);
     send(state?{kind:"thunderwave-story",requestId,...state}:{kind:"error",requestId,error:"STORY_LOCKED"});return;
    }
    if(kind==="rescue-story"&&selectedCampaign&&
      (Object.keys(command).length===2||(Object.keys(command).length===3&&typeof command.expectedStep==="number"&&Number.isSafeInteger(command.expectedStep)&&command.expectedStep>=0&&command.expectedStep<ACCOUNT_RESCUE_STEPS))){
     const state=await store.rescueStory(owner,selectedCampaign,typeof command.expectedStep==="number"?command.expectedStep:undefined);
     send(state?{kind:"rescue-story",requestId,...state}:{kind:"error",requestId,error:"STORY_LOCKED"});return;
    }
    if(kind==="select"&&Object.keys(command).length===3&&campaignId(command.id)){
     const save=await store.select(owner,command.id);selectedCampaign=save?.id??null;send(save?{kind:"selected",requestId,save}:{kind:"error",requestId,error:"NOT_FOUND"});return;
    }
    if(kind==="create"&&Object.keys(command).length===3&&validCampaignIdentity(command.identity)){
     const save=await store.create(owner,command.identity);selectedCampaign=save?.id??null;send(save?{kind:"created",requestId,save}:{kind:"error",requestId,error:"SAVE_REJECTED"});return;
    }
    send({kind:"error",requestId,error:"INVALID_COMMAND"});
   })().catch(()=>send({kind:"error",requestId,error:"UNAVAILABLE"})).finally(()=>{busy=false;});
  });
 });
 return wss;
}
