import type { Pool } from "pg";
import {accountRescueStoryStep,ACCOUNT_RESCUE_STEPS,ACCOUNT_REST_STEPS,ACCOUNT_THUNDERWAVE_STEPS,THUNDERWAVE_REWARD,accountThunderwaveStoryStep} from "./account-rescue-story.js";
import { withStoryCompanion } from "../expeditions/engine/rescue-team-progress.js";
import { applyCampaignExpedition, beginCampaignExpedition, beginThunderwaveExpedition, beginCampaignRevisit, finishCampaignRevisit, normalizeCampaignRevisit, campaignRevisitStages, type CampaignRevisitStage } from "./campaign-expedition.js";
import type { DungeonRun } from "../expeditions/engine/types.js";
import type { ExplorersExpeditionCommand } from "../expeditions/expedition-wire.js";
export const CAMPAIGN_HEROES = [1,4,7,25,52,54,66,104,133,152,155,158,252,255,258,300] as const;
const PARTNERS = [4,1,7,25,152,158,155,255,252,258];
const TYPES: Record<number,string[]> = {1:["grass","poison"],4:["fire"],7:["water"],25:["electric"],52:["normal"],54:["water"],66:["fighting"],104:["ground"],133:["normal"],152:["grass"],155:["fire"],158:["water"],252:["grass"],255:["fire"],258:["water"],300:["normal"]};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export interface CampaignIdentity {id:string;hero:number;partner:number;heroName:string;partnerName:string;}
export interface CampaignSave extends CampaignIdentity {checkpoint:"tiny-woods-entry";createdAt:string;teamName?:string|null;thunderwaveReward?:typeof THUNDERWAVE_REWARD|null;}
export function campaignId(value:unknown):value is string {return typeof value==="string"&&UUID.test(value);}
function name(value:unknown):value is string {return typeof value==="string"&&value===value.trim()&&[...value].length>=1&&[...value].length<=16&&/^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(value);}
export function validCampaignIdentity(value:unknown):value is CampaignIdentity {
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const x=value as Record<string,unknown>;
 return Object.keys(x).length===5&&campaignId(x.id)&&typeof x.hero==="number"&&CAMPAIGN_HEROES.some(id=>id===x.hero)&&typeof x.partner==="number"&&PARTNERS.includes(x.partner)&&!TYPES[x.hero]!.some(t=>TYPES[x.partner as number]!.includes(t))&&name(x.heroName)&&name(x.partnerName);
}
export function validRescueTeamName(value:unknown):value is string {return name(value);}
const fields='id,hero_species AS hero,partner_species AS partner,hero_name AS "heroName",partner_name AS "partnerName",checkpoint,team_name AS "teamName",thunderwave_reward AS "thunderwaveReward",created_at AS "createdAt"';
export async function initializeCampaignSaves(pool:Pool):Promise<void>{
 await pool.query(`CREATE TABLE IF NOT EXISTS mondria_explorers_campaigns (
 id UUID PRIMARY KEY, account_id BIGINT NOT NULL CHECK(account_id>0),
 hero_species INTEGER NOT NULL, partner_species INTEGER NOT NULL,
 hero_name VARCHAR(64) NOT NULL, partner_name VARCHAR(64) NOT NULL,
 checkpoint TEXT NOT NULL DEFAULT 'tiny-woods-entry' CHECK(checkpoint='tiny-woods-entry'),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 )`);
 await pool.query("ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS team_name VARCHAR(64)");
 await pool.query(`ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS thunderwave_step INTEGER NOT NULL DEFAULT 0 CHECK(thunderwave_step BETWEEN 0 AND ${ACCOUNT_THUNDERWAVE_STEPS})`);
 await pool.query("ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS thunderwave_reward JSONB");
 // Existing installations keep their saves; already-cleared rescues start at shot zero.
 await pool.query("ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS post_rescue_step INTEGER NOT NULL DEFAULT 0 CHECK(post_rescue_step BETWEEN 0 AND 9)");
 // Migrate v1 exactly once, preserving previously acknowledged briefing shots.
 // Table lock and transaction-scoped DO block keep concurrent startups safe.
 await pool.query(`DO $migration$
 BEGIN
  LOCK TABLE mondria_explorers_campaigns IN ACCESS EXCLUSIVE MODE;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='mondria_explorers_campaigns'::regclass AND conname='explorers_post_rescue_step_v2') THEN
   ALTER TABLE mondria_explorers_campaigns DROP CONSTRAINT IF EXISTS mondria_explorers_campaigns_post_rescue_step_check;
   UPDATE mondria_explorers_campaigns SET post_rescue_step=post_rescue_step+${ACCOUNT_REST_STEPS} WHERE post_rescue_step>6;
   ALTER TABLE mondria_explorers_campaigns ADD CONSTRAINT explorers_post_rescue_step_v2 CHECK(post_rescue_step BETWEEN 0 AND ${ACCOUNT_RESCUE_STEPS});
  END IF;
 END;
 $migration$`);
 await pool.query("CREATE INDEX IF NOT EXISTS explorers_campaign_account_idx ON mondria_explorers_campaigns(account_id,created_at,id)");
 await pool.query(`CREATE TABLE IF NOT EXISTS mondria_explorers_campaign_expeditions (
 campaign_id UUID PRIMARY KEY REFERENCES mondria_explorers_campaigns(id) ON DELETE CASCADE,
 run_json JSONB NOT NULL CHECK(jsonb_typeof(run_json)='object'),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 )`);
 await pool.query("ALTER TABLE mondria_explorers_campaign_expeditions ADD COLUMN IF NOT EXISTS first_rescue_json JSONB");
 await pool.query("ALTER TABLE mondria_explorers_campaign_expeditions ADD COLUMN IF NOT EXISTS revisit_json JSONB");
}
export class AccountCampaignStore {
 constructor(private readonly pool:Pool){}
 async townAvatar(accountId:number,id:string):Promise<{name:string;species:number}|null>{
  const result=await this.pool.query<{name:string;species:number}>(
   "SELECT hero_name AS name, hero_species AS species FROM mondria_explorers_campaigns WHERE account_id=$1 AND id=$2 AND post_rescue_step=$3",
   [accountId,id,ACCOUNT_RESCUE_STEPS]);
  return result.rows[0]??null;
 }
 /** Serialize all mutations for this campaign, including requests from multiple tabs.
  * State admission derives the hero solely from the owned saved identity. */
 async expedition(accountId:number,id:string,command:ExplorersExpeditionCommand,retry=false,expectedRunId?:string,advance=false,revisitStage?:CampaignRevisitStage):Promise<unknown>{
  if(!campaignId(id))return null;
  const client=await this.pool.connect();
  try{
   await client.query("BEGIN");
   const save=(await client.query<CampaignSave & {post_rescue_step:number;thunderwave_step:number}>("SELECT "+fields+",post_rescue_step,thunderwave_step FROM mondria_explorers_campaigns WHERE account_id=$1 AND id=$2 FOR UPDATE",[accountId,id])).rows[0];
   if(!save){await client.query("ROLLBACK");return null;}
   const record=(await client.query<{run_json:DungeonRun;first_rescue_json:DungeonRun|null;revisit_json:DungeonRun|null}>("SELECT run_json,first_rescue_json,revisit_json FROM mondria_explorers_campaign_expeditions WHERE campaign_id=$1",[id])).rows[0];
   const existing=record?.run_json;
   const revisit=record?.revisit_json;
   const stages=existing?campaignRevisitStages(existing,record?.first_rescue_json??null,save.post_rescue_step===ACCOUNT_RESCUE_STEPS&&Boolean(save.teamName),save.thunderwave_step===ACCOUNT_THUNDERWAVE_STEPS):[];
   const decorate=(event:object,campaignReplay=false)=>({...event,campaignReplay,revisitStages:stages});
   if(revisitStage!==undefined){
    if(retry||advance||command.action!=="state"||!existing||existing.runId!==expectedRunId||revisit?.status==="active"||!stages.includes(revisitStage)){await client.query("ROLLBACK");return null;}
    const next=beginCampaignRevisit(save,existing,revisitStage);
    await client.query("UPDATE mondria_explorers_campaign_expeditions SET revisit_json=$2::jsonb,updated_at=NOW() WHERE campaign_id=$1",[id,JSON.stringify(next)]);
    await client.query("COMMIT");return decorate(applyCampaignExpedition(next,command).event,true);
   }
   if(revisit?.status==="active"){
    if(!existing||retry||advance||(command.action!=="state"&&revisit.runId!==expectedRunId)){await client.query("ROLLBACK");return null;}
    if(revisit.hero.individualId!==id||revisit.hero.speciesId!==save.hero||!stages.some(stage=>stage===revisit.dungeonId))throw Error("campaign-revisit-mismatch");
    const normalized=normalizeCampaignRevisit(revisit);
    const result=applyCampaignExpedition(normalized,command);
    if(result.run!==revisit){
     if(result.run.status==="cleared"){
      const main=finishCampaignRevisit(existing,result.run);
      await client.query("UPDATE mondria_explorers_campaign_expeditions SET run_json=$2::jsonb,revisit_json=NULL,updated_at=NOW() WHERE campaign_id=$1",[id,JSON.stringify(main)]);
     }else{
      await client.query("UPDATE mondria_explorers_campaign_expeditions SET revisit_json=$2::jsonb,updated_at=NOW() WHERE campaign_id=$1",[id,result.run.status==="active"?JSON.stringify(result.run):null]);
     }
    }
    await client.query("COMMIT");return decorate(result.event,true);
   }
   if(advance){
    if(retry||command.action!=="state"||!existing||existing.runId!==expectedRunId||existing.status!=="cleared"||existing.dungeonId!=="tiny-woods"||save.post_rescue_step!==ACCOUNT_RESCUE_STEPS||!save.teamName){await client.query("ROLLBACK");return null;}
    const next=beginThunderwaveExpedition(save,existing);
    await client.query("UPDATE mondria_explorers_campaign_expeditions SET first_rescue_json=run_json,run_json=$2::jsonb,updated_at=NOW() WHERE campaign_id=$1",[id,JSON.stringify(next)]);
    await client.query("COMMIT");return decorate(applyCampaignExpedition(next,command).event);
   }
   if((retry||command.action!=="state")&&(!existing||existing.runId!==expectedRunId)){await client.query("ROLLBACK");return null;}
   if((!existing||retry)&&command.action!=="state"){await client.query("ROLLBACK");return null;}
   if(retry&&existing&&existing.status!=="fainted"&&existing.status!=="abandoned"){
    await client.query("ROLLBACK");return null;
   }
   const run=(!existing||retry)?(existing?.dungeonId==="thunderwave-cave"?(record?.first_rescue_json?beginThunderwaveExpedition(save,record.first_rescue_json):(()=>{throw Error("missing-first-rescue");})()):beginCampaignExpedition(save,undefined,undefined,existing??undefined)):withStoryCompanion(existing,save.partner);
   if(run.hero.individualId!==id||run.hero.speciesId!==save.hero||!["tiny-woods","thunderwave-cave"].includes(run.dungeonId))throw Error("campaign-run-mismatch");
   const result=applyCampaignExpedition(run,command);
   if(run!==existing||result.run!==run)await client.query("INSERT INTO mondria_explorers_campaign_expeditions(campaign_id,run_json) VALUES($1,$2::jsonb) ON CONFLICT(campaign_id) DO UPDATE SET run_json=EXCLUDED.run_json,updated_at=NOW()",[id,JSON.stringify(result.run)]);
   await client.query("COMMIT");
   return decorate(result.event);
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 }
 /** Acknowledging story dialogue never grants a clear or changes the dungeon.
  * Shares the account-owned campaign row lock with expedition mutations. */
 async rescueStory(accountId:number,id:string,expectedStep?:number):Promise<{step:number}|null>{
  if(!campaignId(id))return null;
  const client=await this.pool.connect();
  try{
   await client.query("BEGIN");
   const saved=(await client.query<{post_rescue_step:number}>("SELECT post_rescue_step FROM mondria_explorers_campaigns WHERE account_id=$1 AND id=$2 FOR UPDATE",[accountId,id])).rows[0];
   if(!saved){await client.query("ROLLBACK");return null;}
   const run=(await client.query<{run_json:DungeonRun}>("SELECT run_json FROM mondria_explorers_campaign_expeditions WHERE campaign_id=$1",[id])).rows[0]?.run_json;
   const step=accountRescueStoryStep(run,id,saved.post_rescue_step,expectedStep);
   if(step===null){await client.query("ROLLBACK");return null;}
   if(step!==saved.post_rescue_step)await client.query("UPDATE mondria_explorers_campaigns SET post_rescue_step=$3 WHERE account_id=$1 AND id=$2",[accountId,id,step]);
   await client.query("COMMIT");return {step};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 }
 /** Separate, idempotent reward ledger and dialogue state for the second rescue. */
 async thunderwaveStory(accountId:number,id:string,expectedStep?:number):Promise<{step:number;reward:typeof THUNDERWAVE_REWARD|null}|null>{
  if(!campaignId(id))return null;
  const client=await this.pool.connect();
  try{
   await client.query("BEGIN");
   const saved=(await client.query<{thunderwave_step:number;thunderwave_reward:typeof THUNDERWAVE_REWARD|null;post_rescue_step:number}>("SELECT thunderwave_step,thunderwave_reward,post_rescue_step FROM mondria_explorers_campaigns WHERE account_id=$1 AND id=$2 FOR UPDATE",[accountId,id])).rows[0];
   if(!saved||saved.post_rescue_step!==ACCOUNT_RESCUE_STEPS){await client.query("ROLLBACK");return null;}
   const run=(await client.query<{run_json:DungeonRun}>("SELECT run_json FROM mondria_explorers_campaign_expeditions WHERE campaign_id=$1",[id])).rows[0]?.run_json;
   const step=accountThunderwaveStoryStep(run,id,saved.thunderwave_step,expectedStep);
   if(step===null){await client.query("ROLLBACK");return null;}
   const reward=saved.thunderwave_reward??(step>=2?THUNDERWAVE_REWARD:null);
   if(step!==saved.thunderwave_step||reward!==saved.thunderwave_reward)await client.query("UPDATE mondria_explorers_campaigns SET thunderwave_step=$3,thunderwave_reward=$4::jsonb WHERE account_id=$1 AND id=$2",[accountId,id,step,reward===null?null:JSON.stringify(reward)]);
   await client.query("COMMIT");return {step,reward};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 }
 /** Naming is allowed only after the first rescue and the team proposal.
  * One owned row lock makes the first name immutable and advances shot 4 once.
  * Older saves can supply their missing name at later checkpoints. */
 async nameTeam(accountId:number,id:string,teamName:string):Promise<{teamName:string;step:number}|null>{
  if(!campaignId(id)||!validRescueTeamName(teamName))return null;
  const client=await this.pool.connect();
  try{
   await client.query("BEGIN");
   const saved=(await client.query<{post_rescue_step:number;team_name:string|null}>("SELECT post_rescue_step,team_name FROM mondria_explorers_campaigns WHERE account_id=$1 AND id=$2 FOR UPDATE",[accountId,id])).rows[0];
   const run=saved?(await client.query<{run_json:DungeonRun}>("SELECT run_json FROM mondria_explorers_campaign_expeditions WHERE campaign_id=$1",[id])).rows[0]?.run_json:undefined;
   if(!saved||saved.post_rescue_step<4||accountRescueStoryStep(run,id,saved.post_rescue_step)===null){await client.query("ROLLBACK");return null;}
   if(saved.team_name&&saved.team_name!==teamName){await client.query("ROLLBACK");return null;}
   const step=saved.post_rescue_step===4?5:saved.post_rescue_step;
   await client.query("UPDATE mondria_explorers_campaigns SET team_name=$3,post_rescue_step=$4 WHERE account_id=$1 AND id=$2",[accountId,id,teamName,step]);
   await client.query("COMMIT");return {teamName,step};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 }
 async list(accountId:number):Promise<CampaignSave[]>{
  return (await this.pool.query<CampaignSave>("SELECT "+fields+" FROM mondria_explorers_campaigns WHERE account_id=$1 ORDER BY created_at,id LIMIT 20",[accountId])).rows;
 }
 async select(accountId:number,id:string):Promise<CampaignSave|null>{
  if(!campaignId(id))return null;
  return (await this.pool.query<CampaignSave>("SELECT "+fields+" FROM mondria_explorers_campaigns WHERE account_id=$1 AND id=$2",[accountId,id])).rows[0]??null;
 }
 /** A single atomic DELETE locks the same parent row as expedition/story writes.
  * The foreign key cascades the expedition; no other account or game mode is touched. */
 async deleteSave(accountId:number,id:string):Promise<boolean>{
  if(!Number.isSafeInteger(accountId)||accountId<=0||!campaignId(id))return false;
  const result=await this.pool.query("DELETE FROM mondria_explorers_campaigns WHERE account_id=$1 AND id=$2 RETURNING id",[accountId,id]);
  return result.rowCount===1;
 }
 async create(accountId:number,identity:CampaignIdentity):Promise<CampaignSave|null>{
  if(!validCampaignIdentity(identity))return null;
  const client=await this.pool.connect();
  try{
   await client.query("BEGIN");
   await client.query("SELECT pg_advisory_xact_lock($1::bigint)",[accountId]);
   const existing=(await client.query<CampaignSave>("SELECT "+fields+" FROM mondria_explorers_campaigns WHERE account_id=$1 AND id=$2",[accountId,identity.id])).rows[0];
   if(existing){await client.query("COMMIT");return existing.hero===identity.hero&&existing.partner===identity.partner&&existing.heroName===identity.heroName&&existing.partnerName===identity.partnerName?existing:null;}
   const count=(await client.query<{n:number}>("SELECT count(*)::int AS n FROM mondria_explorers_campaigns WHERE account_id=$1",[accountId])).rows[0]?.n??20;
   if(count>=20){await client.query("ROLLBACK");return null;}
   const saved=(await client.query<CampaignSave>("INSERT INTO mondria_explorers_campaigns(id,account_id,hero_species,partner_species,hero_name,partner_name) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING RETURNING "+fields,[identity.id,accountId,identity.hero,identity.partner,identity.heroName,identity.partnerName])).rows[0]??null;
   await client.query("COMMIT");return saved;
  }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
 }
}
