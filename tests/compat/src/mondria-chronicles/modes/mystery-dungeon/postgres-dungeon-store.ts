import { restoreDungeonRun } from "../../../shared/dungeon-run-restore.js";
import { randomInt, randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { validPokemonIndividualId } from "../../world/pokemon-individual-id.js";
import { validDungeonStarterNickname } from "./starter-nickname.js";
import { validPmdoStoryFlag } from "../../../shared/pmdo-story-flags.js";
import { unavailableDungeonCompute, type DungeonComputePort } from "./dungeon-compute-port.js";
import type { DungeonClientView } from "../../../shared/dungeon-client-view.js";
import { SKY_DUNGEON_ID, SKY_FLOOR_WIDTH, SKY_FLOOR_HEIGHT } from "../../../shared/dungeon-layout-constants.js";
import { dungeonStage, dungeonStoryCheckpoint } from "./stages.js";
import { expeditionStoryAdmission, requiresExpeditionStoryFlags, type ExpeditionStoryAdmission } from "../../../shared/rescue-story-admission.js";
import type { DungeonRescueInstanceTicket } from "../../../shared/dungeon-rescue-ticket.js";
import type { DungeonCoopExpedition, DungeonCoopStep,
  TrustedDungeonCoopPokemon } from "../../../shared/dungeon-compute-contract.js";
import type {
  DungeonAction, DungeonAbandonResult, DungeonHero, DungeonMove, DungeonRun, DungeonStepResult,
} from "./types.js";

/** Each eligible entry corresponds to exactly one currently owned individual. */
export interface OwnedDungeonPokemon {
  readonly individualId: string;
  readonly species: string;
  readonly pokedexNumber: number;
  readonly formKey: string | null;
  readonly worldLevel: number;
  readonly shiny: boolean;
  readonly location: "party" | "pc";
  readonly position: number;
}

export interface DungeonStarterProfile {
  readonly individualId: string;
  /** Nullable only for starters created before the naming screen was added. */
  readonly nickname: string | null;
}

interface OwnedRosterRow {
  readonly individual_id: string;
  readonly species: string;
  readonly pokedex_number: number;
  readonly form_key: string | null;
  readonly level: number;
  readonly shiny: boolean;
  readonly location: "party" | "pc";
  readonly position: number;
}

interface OwnershipRow {
  readonly copies: number;
  readonly owned: number;
  readonly species_id: number | null;
}
interface ProgressRow {
  readonly owner_player_id: string | number;
  readonly dungeon_level: number;
  readonly dungeon_experience: number;
  readonly stats_json: unknown;
}
interface RunRow {
  readonly run_id: string;
  readonly pokemon_individual_id: string;
  readonly revision: number;
  readonly run_json: unknown;
  readonly status: string;
}

function validPlayerId(id: number): void {
  if (!Number.isSafeInteger(id) || id < 1) throw new RangeError("invalid-dungeon-owner");
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}
function integerIn(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) &&
    value >= min && value <= max;
}

/** Restore dungeon-only stats. A fresh expedition always starts with full HP and PP. */
function restoreDungeonHero(base: DungeonHero, progress: ProgressRow): DungeonHero {
  const stats = record(progress.stats_json);
  if (!integerIn(progress.dungeon_level, 0, 100) ||
      !integerIn(progress.dungeon_experience, 0, 2_000_000_000))
    throw new Error("invalid-dungeon-progress");
  const maxHp = stats?.maxHp;
  const attack = stats?.attack;
  const defense = stats?.defense;
  const moveData = stats?.moves;
  const moves: DungeonMove[] = Array.isArray(moveData) && moveData.length <= 4 &&
    moveData.length > 0 && moveData.every(move => {
      const data = record(move);
      return data !== null && typeof data.name === "string" && data.name.length <= 80 &&
        data.name.length > 0 && integerIn(data.power, 0, 999) &&
        integerIn(data.range, 1, 10) && integerIn(data.maxPp, 1, 99);
    })
    ? moveData.map(move => {
      const data = record(move)!;
      return {
        name: data.name as string, power: data.power as number,
        range: data.range as number, maxPp: data.maxPp as number,
        pp: data.maxPp as number,
      };
    }) : [...base.moves];
  const hp = integerIn(maxHp, 1, 10000) ? maxHp : base.maxHp;
  return {
    ...base,
    dungeonLevel: Math.max(1, progress.dungeon_level),
    dungeonExperience: progress.dungeon_experience,
    maxHp: hp, hp,
    attack: integerIn(attack, 1, 10000) ? attack : base.attack,
    defense: integerIn(defense, 0, 10000) ? defense : base.defense,
    moves,
  };
}

export function progressStats(hero: DungeonHero): string {
  return JSON.stringify({
    maxHp: hero.maxHp, attack: hero.attack, defense: hero.defense,
    moves: hero.moves.map(move => ({
      name: move.name, power: move.power, range: move.range, maxPp: move.maxPp,
    })),
  });
}

/** Reuse the same strict snapshot validator in Chronicles and Explorers. */
export function restoreRun(row: RunRow): DungeonRun {
  return restoreDungeonRun<DungeonRun>(row, {
    floorWidth: SKY_FLOOR_WIDTH,
    floorHeight: SKY_FLOOR_HEIGHT,
    skyDungeonId: SKY_DUNGEON_ID,
    stageFloors: id => dungeonStage(id)?.floors,
    validIndividualId: validPokemonIndividualId,
  });
}

interface CoopInstanceRow {
  readonly instance_id: string;
  readonly stage_id: string;
  readonly revision: number;
  readonly status: string;
  readonly snapshot_json: unknown;
}
interface CoopMemberRow {
  readonly instance_id: string;
  readonly player_id: number | string;
  readonly pokemon_individual_id: string;
  readonly active: boolean;
}

/** Never let malformed or mixed-party JSON reach the shared reducer. */
export function restoreCoopSnapshot(
  row: CoopInstanceRow, members: readonly CoopMemberRow[],
): DungeonCoopExpedition {
  const data = record(row.snapshot_json);
  const dungeon = record(data?.dungeon);
  const heroes = data?.heroes;
  if (!data || !dungeon || !Array.isArray(heroes) || heroes.length !== 3 ||
      members.length !== 3 || data.instanceId !== row.instance_id ||
      data.stageId !== row.stage_id || dungeon.dungeonId !== row.stage_id ||
      dungeon.runId !== row.instance_id || dungeon.revision !== row.revision ||
      dungeon.status !== row.status || !dungeonStage(row.stage_id) ||
      !validPokemonIndividualId(row.instance_id))
    throw new Error("dungeon-coop-snapshot-invalid");
  const usedIds = new Set<number>();
  const usedLocations = new Set<string>();
  const speciesMap = new Map<number, string>();
  for (const member of members) {
    const id = Number(member.player_id);
    if (!Number.isSafeInteger(id) || id < 1 || usedIds.has(id) ||
        !validPokemonIndividualId(member.pokemon_individual_id))
      throw new Error("dungeon-coop-members-invalid");
    usedIds.add(id);
    speciesMap.set(id, member.pokemon_individual_id);
  }
  for (const value of heroes) {
    const hero = record(value);
    const id = hero?.playerId;
    if (!hero || !integerIn(id, 1, Number.MAX_SAFE_INTEGER) ||
        speciesMap.get(id) !== hero.individualId ||
        !integerIn(hero.x, 0, SKY_FLOOR_WIDTH - 1) ||
        !integerIn(hero.y, 0, SKY_FLOOR_HEIGHT - 1) ||
        usedLocations.has(hero.x + "," + hero.y))
      throw new Error("dungeon-coop-hero-invalid");
    usedLocations.add(hero.x + "," + hero.y);
    // The existing solo validator checks complete floor, combat and item state.
    restoreRun({
      run_id: row.instance_id,
      pokemon_individual_id: hero.individualId as string,
      revision: row.revision, status: row.status,
      run_json: { ...dungeon, hero },
    });
    const floor = record(dungeon.floor);
    const rows = floor?.rows;
    if (!Array.isArray(rows) || rows[hero.y as number]?.[hero.x as number] === "#")
      throw new Error("dungeon-coop-hero-wall");
  }
  if (usedLocations.size !== 3 || new Set(heroes.map(
      (hero: { playerId: number }) => hero.playerId,
    )).size !== 3 || heroes.some((hero: { playerId: number }) =>
      !speciesMap.has(hero.playerId)))
    throw new Error("dungeon-coop-hero-membership-invalid");
  const leader = record(heroes[0]);
  const savedLeader = record(dungeon.hero);
  if (!leader || !savedLeader ||
      leader.individualId !== savedLeader.individualId ||
      leader.x !== savedLeader.x || leader.y !== savedLeader.y ||
      leader.hp !== savedLeader.hp)
    throw new Error("dungeon-coop-leader-drift");
  return row.snapshot_json as DungeonCoopExpedition;
}

/**
 * DB-backed, server-only dungeon coordinator. Never receives world stats or
 * Pokémon claims from a client. The caller supplies an authenticated player ID.
 * Socket routes may read owned rosters and fog-filtered active runs only.
 * Durable begin/advance/abandon mutations remain offline pending the complete login recovery protocol.
 */
export class PostgresMysteryDungeonStore {
  public constructor(
    private readonly pool: Pick<Pool, "connect">,
    private readonly compute: DungeonComputePort = unavailableDungeonCompute,
  ) {}

  /** Authenticated roster reads use the same compute authority as turns. */
  public async projectView(run: DungeonRun): Promise<DungeonClientView> {
    return this.compute.projectSolo(run);
  }

  private async transaction<T>(
    work: (client: PoolClient) => Promise<T>,
    beforeCommit?: () => void,
  ): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await work(client);
      beforeCommit?.();
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* Preserve original failure. */ }
      throw error;
    } finally {
      client.release();
    }
  }

  /** Locks the owner row; serializes all dungeon commands for one trainer. */
  private async lockPlayer(client: PoolClient, playerId: number): Promise<void> {
    const result = await client.query(
      "SELECT id FROM players WHERE id = $1 FOR UPDATE", [playerId],
    );
    if (result.rowCount !== 1) throw new Error("dungeon-trainer-not-found");
  }

  /**
   * A UUID must appear in exactly one live party/PC row globally, owned by
   * this character. Pokédex caught flags can never authorize dungeon entry.
   */
  private async starterId(client: PoolClient, playerId: number): Promise<string | null> {
    const result = await client.query<{ pokemon_individual_id: string }>(
      "SELECT pokemon_individual_id FROM dungeon_starters WHERE player_id = $1", [playerId],
    );
    return result.rows[0]?.pokemon_individual_id ?? null;
  }

  private async lockStarter(client: PoolClient, playerId: number, individualId: string): Promise<void> {
    const result = await client.query(
      "INSERT INTO dungeon_starters(player_id, pokemon_individual_id) VALUES ($1, $2) " +
      "ON CONFLICT (player_id) DO NOTHING", [playerId, individualId],
    );
    if (result.rowCount !== 1 && await this.starterId(client, playerId) !== individualId)
      throw new Error("dungeon-starter-already-chosen");
  }

  /** Read-only, player-scoped hub inventory inspection; no transfers or world mutations. */
  public async getGroundInventory(playerId: number): Promise<{
    items: readonly {itemId: number; quantity: number}[]; truncated: boolean
  }> {
    validPlayerId(playerId);
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      const result = await client.query<{item_id: number; quantity: number}>(
        "SELECT item_id, quantity FROM player_inventory " +
        "WHERE player_id=$1 AND quantity>0 ORDER BY item_id LIMIT 26", [playerId]);
      return {items: result.rows.slice(0,25).map(row => ({
        itemId: Number(row.item_id), quantity: Number(row.quantity)
      })), truncated: result.rows.length>25};
    });
  }

  /** Persistent player-specific NPC and ground-event flags, never browser-owned. */
  public async getGroundStoryFlags(playerId: number): Promise<ReadonlySet<string>> {
    validPlayerId(playerId);
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      return this.groundStoryFlagsLocked(client, playerId);
    });
  }

  private async groundStoryFlagsLocked(client: PoolClient, playerId: number): Promise<ReadonlySet<string>> {
    const result = await client.query<{flag:string}>(
      "SELECT flag FROM dungeon_ground_story_flags WHERE player_id=$1", [playerId]);
    return new Set(result.rows.map(row=>row.flag).filter(validPmdoStoryFlag));
  }

  /** Trusted story adapters only. Do not expose this as an arbitrary client command. */
  public async grantGroundStoryFlag(playerId: number, flag: string): Promise<boolean> {
    validPlayerId(playerId);
    if (!validPmdoStoryFlag(flag)) throw new Error("invalid-dungeon-ground-story-flag");
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      const result = await client.query(
        "INSERT INTO dungeon_ground_story_flags(player_id,flag) VALUES($1,$2) " +
        "ON CONFLICT (player_id,flag) DO NOTHING", [playerId,flag]);
      return result.rowCount===1;
    });
  }

  /** A settled choice is always read from PostgreSQL, never browser storage. */
  public async getStarter(playerId: number): Promise<DungeonStarterProfile | null> {
    validPlayerId(playerId);
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      const result = await client.query<{
        pokemon_individual_id: string; nickname: string | null;
      }>("SELECT pokemon_individual_id, nickname FROM dungeon_starters WHERE player_id = $1", [playerId]);
      const row = result.rows[0];
      if (!row) return null;
      if (!validPokemonIndividualId(row.pokemon_individual_id) ||
          row.nickname !== null && !validDungeonStarterNickname(row.nickname))
        throw new Error("dungeon-starter-profile-invalid");
      return { individualId: row.pokemon_individual_id, nickname: row.nickname };
    });
  }

  /** One-time owned starter binding; legacy players may name the SAME Pokémon once. */
  public async chooseStarter(playerId: number, individualId: string, nickname: string,
    isChoiceActive: () => boolean): Promise<DungeonStarterProfile> {
    validPlayerId(playerId);
    if (!validPokemonIndividualId(individualId) || !validDungeonStarterNickname(nickname))
      throw new RangeError("dungeon-starter-choice-invalid");
    const assertChoice = (): void => {
      if (!isChoiceActive()) throw new Error("dungeon-starter-session-stale");
    };
    assertChoice();
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      assertChoice();
      await this.ownedPokemon(client, playerId, individualId);
      const previous = await client.query<{
        pokemon_individual_id: string; nickname: string | null;
      }>("SELECT pokemon_individual_id, nickname FROM dungeon_starters WHERE player_id = $1 FOR UPDATE",
        [playerId]);
      const current = previous.rows[0];
      if (current) {
        if (current.pokemon_individual_id !== individualId || current.nickname !== null)
          throw new Error("dungeon-starter-already-chosen");
        await client.query("UPDATE dungeon_starters SET nickname = $2 WHERE player_id = $1 AND nickname IS NULL",
          [playerId, nickname]);
        assertChoice();
        return { individualId, nickname };
      }
      const existingProgress = await client.query<{ owner_player_id: string | number }>(
        "SELECT owner_player_id FROM dungeon_pokemon_progress WHERE pokemon_individual_id=$1 FOR UPDATE",
        [individualId]);
      if (existingProgress.rows.some(row => Number(row.owner_player_id) !== playerId))
        throw new Error("dungeon-starter-progress-owner-mismatch");
      await client.query(
        "INSERT INTO dungeon_pokemon_progress(pokemon_individual_id,owner_player_id,dungeon_level) " +
        "VALUES ($1,$2,1) ON CONFLICT (pokemon_individual_id) DO NOTHING", [individualId, playerId],
      );
      await client.query(
        "INSERT INTO dungeon_starters(player_id,pokemon_individual_id,nickname) VALUES ($1,$2,$3)",
        [playerId, individualId, nickname],
      );
      assertChoice();
      return { individualId, nickname };
    }, assertChoice);
  }

  private async ownedPokemon(
    client: PoolClient, playerId: number, individualId: string,
  ): Promise<number> {
    const result = await client.query<OwnershipRow>(`
WITH locations AS (
  SELECT player_id, pokedex_number FROM player_party WHERE individual_id = $2
  UNION ALL
  SELECT player_id, pokedex_number FROM captured_pokemon WHERE individual_id = $2
)
SELECT COUNT(*)::integer AS copies,
       COUNT(*) FILTER (WHERE player_id = $1)::integer AS owned,
       MIN(pokedex_number)::integer AS species_id
FROM locations
`, [playerId, individualId]);
    const row = result.rows[0];
    if (!row || row.copies !== 1 || row.owned !== 1 || row.species_id === null ||
        !integerIn(row.species_id, 1, 2000))
      throw new Error("dungeon-pokemon-not-owned-or-ambiguous");
    return row.species_id;
  }

  /**
   * Server-authoritative owned roster for the Dungeon hub. The query only
   * includes actual party/PC individuals and excludes ambiguous duplicate IDs.
   * No Pokédex capture flags or client-supplied species claims are involved.
   */
  public async listOwned(playerId: number): Promise<readonly OwnedDungeonPokemon[]> {
    validPlayerId(playerId);
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      const starterId = await this.starterId(client, playerId);
      const result = await client.query<OwnedRosterRow>(`
WITH roster AS (
  SELECT individual_id, species, pokedex_number, form_key, level, shiny,
         'party'::text AS location, slot::integer AS position
    FROM player_party WHERE player_id = $1
  UNION ALL
  SELECT individual_id, species, pokedex_number, form_key, level, shiny,
         'pc'::text AS location, ordinal::integer AS position
    FROM captured_pokemon WHERE player_id = $1
),
copies AS (
  SELECT individual_id, COUNT(*)::integer AS total
  FROM (
    SELECT individual_id FROM player_party
     WHERE individual_id IN (SELECT individual_id FROM roster)
    UNION ALL
    SELECT individual_id FROM captured_pokemon
     WHERE individual_id IN (SELECT individual_id FROM roster)
  ) owners GROUP BY individual_id
)
SELECT r.* FROM roster r
JOIN copies c ON c.individual_id = r.individual_id AND c.total = 1
WHERE ($2::uuid IS NULL OR r.individual_id = $2)
ORDER BY CASE WHEN r.location = 'party' THEN 0 ELSE 1 END, r.position
`, [playerId, starterId]);
      return result.rows.flatMap(row => {
        if (!validPokemonIndividualId(row.individual_id) ||
            !integerIn(row.pokedex_number, 1, 2000) ||
            !integerIn(row.level, 1, 100) ||
            !integerIn(row.position, 0, row.location === "party" ? 5 : 269) ||
            (row.location !== "party" && row.location !== "pc")) return [];
        return [{
          individualId: row.individual_id,
          species: row.species,
          pokedexNumber: row.pokedex_number,
          formKey: row.form_key,
          worldLevel: row.level,
          shiny: row.shiny,
          location: row.location,
          position: row.position,
        }];
      });
    });
  }

  /**
   * Read-only admission preflight, serialized with starts by the trainer row.
   * This answers only whether a selected, currently owned individual can
   * qualify at this instant; it never reserves a dungeon run or moves funds.
   */
  private async admissionEligibilityLocked(
    client: PoolClient, playerId: number, individualId: string,
  ): Promise<{ readonly eligible: true } | {
    readonly eligible: false;
    readonly reason: "RUN_ACTIVE" | "PROGRESS_OWNER_MISMATCH";
  }> {
    await this.ownedPokemon(client, playerId, individualId);
    const starterId = await this.starterId(client, playerId);
    if (starterId !== null && starterId !== individualId)
      return { eligible: false, reason: "PROGRESS_OWNER_MISMATCH" };
    const active = await client.query(
      "SELECT 1 FROM dungeon_runs WHERE player_id = $1 AND status = 'active' LIMIT 1",
      [playerId],
    );
    if (active.rows.length !== 0) return { eligible: false, reason: "RUN_ACTIVE" };
    const coop = await client.query(
      "SELECT 1 FROM dungeon_coop_members WHERE player_id = $1 AND active = TRUE LIMIT 1",
      [playerId],
    );
    if (coop.rows.length !== 0) return { eligible: false, reason: "RUN_ACTIVE" };
    const progress = await client.query<{ owner_player_id: number | string }>(
      "SELECT owner_player_id FROM dungeon_pokemon_progress WHERE pokemon_individual_id = $1 FOR UPDATE",
      [individualId],
    );
    if (progress.rows.length > 0 && Number(progress.rows[0]!.owner_player_id) !== playerId)
      return { eligible: false, reason: "PROGRESS_OWNER_MISMATCH" };
    return { eligible: true };
  }

  /**
   * Used by the distributed admission journal AFTER locking the same player
   * row in the same SQL transaction. Never accept a browser-provided identity.
   */
  public async validateDistributedAdmissionOwnership(
    client: PoolClient, playerId: number, individualId: string,
  ): Promise<void> {
    validPlayerId(playerId);
    if (!validPokemonIndividualId(individualId))
      throw new RangeError("invalid-dungeon-pokemon-id");
    const eligibility = await this.admissionEligibilityLocked(client, playerId, individualId);
    if (!eligibility.eligible)
      throw new Error("distributed-admission-" + eligibility.reason.toLowerCase());
  }

  public async checkAdmission(
    playerId: number, individualId: string,
  ): Promise<{ readonly eligible: true } | {
    readonly eligible: false;
    readonly reason: "RUN_ACTIVE" | "PROGRESS_OWNER_MISMATCH";
  }> {
    validPlayerId(playerId);
    if (!validPokemonIndividualId(individualId))
      throw new RangeError("invalid-dungeon-pokemon-id");
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      return this.admissionEligibilityLocked(client, playerId, individualId);
    });
  }

  /** Single-query read of persisted cleared runs for the Rescue Town story board.
   * Never promotes client-only preview victories or trusts a requested stage ID.
   */
  public async getStoryUnlockedIndex(playerId:number):Promise<number> {
    validPlayerId(playerId);
    return this.transaction(async client => {
      await this.lockPlayer(client,playerId);
      return dungeonStoryCheckpoint(await this.clearedStagesLocked(client, playerId));
    });
  }

  private async clearedStagesLocked(client: PoolClient, playerId: number): Promise<string[]> {
    const result = await client.query<{dungeon_id:string}>(`
SELECT DISTINCT run_json ->> 'dungeonId' AS dungeon_id
FROM dungeon_runs WHERE player_id = $1 AND status = 'cleared'
`, [playerId]);
    return result.rows.map(row => row.dungeon_id);
  }

  /** Shared by solo, distributed and cooperative admission under the same
   * trainer row lock as writes. Never trust a cached roster or client flag. */
  private async expeditionAdmissionLocked(client: PoolClient, playerId: number,
    stageId: string): Promise<ExpeditionStoryAdmission> {
    const cleared = await this.clearedStagesLocked(client, playerId);
    const flags = requiresExpeditionStoryFlags(stageId, dungeonStoryCheckpoint(cleared))
      ? await this.groundStoryFlagsLocked(client, playerId) : null;
    return expeditionStoryAdmission(stageId, cleared, flags);
  }

  /** The same authoritative sequential unlock rule used by begin(), for lobby preflight. */
  public async isStageUnlocked(playerId: number, stageId: string): Promise<boolean> {
    validPlayerId(playerId);
    if (!dungeonStage(stageId)) return false;
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      return (await this.expeditionAdmissionLocked(client, playerId, stageId)) === "allowed";
    });
  }



  /** Caller owns all three world leases. Trainer locks always use ascending order. */
  private async verifyCoopTicket(
    client: PoolClient,
    ticket: DungeonRescueInstanceTicket,
    assertActive: () => void,
  ): Promise<readonly TrustedDungeonCoopPokemon[]> {
    const members = ticket.members;
    if (!validPokemonIndividualId(ticket.instanceId) ||
        !dungeonStage(ticket.stageId) || !Number.isSafeInteger(ticket.seed) ||
        ticket.seed < 0 || ticket.seed > 0xffffffff || members.length !== 3 ||
        new Set(members.map(member => member.playerId)).size !== 3 ||
        new Set(members.map(member => member.individualId)).size !== 3 ||
        !members.every(member =>
          Number.isSafeInteger(member.playerId) && member.playerId > 0 &&
          validPokemonIndividualId(member.individualId)))
      throw new RangeError("dungeon-coop-ticket-invalid");
    const sorted = [...members].sort((a, b) => a.playerId - b.playerId);
    for (const member of sorted) {
      await this.lockPlayer(client, member.playerId);
      assertActive();
    }
    const verified = new Map<number, TrustedDungeonCoopPokemon>();
    for (const member of sorted) {
      const speciesId = await this.ownedPokemon(
        client, member.playerId, member.individualId,
      );
      if (await this.starterId(client, member.playerId) !== member.individualId)
        throw new Error("dungeon-coop-starter-required");
      assertActive();
      const solo = await client.query(
        "SELECT 1 FROM dungeon_runs WHERE player_id = $1 AND status = 'active' LIMIT 1",
        [member.playerId],
      );
      const group = await client.query(
        "SELECT 1 FROM dungeon_coop_members WHERE player_id = $1 AND active = TRUE LIMIT 1",
        [member.playerId],
      );
      assertActive();
      if (solo.rows.length !== 0 || group.rows.length !== 0)
        throw new Error("dungeon-coop-run-active");
      const progress = await client.query<{ owner_player_id: number | string }>(
        "SELECT owner_player_id FROM dungeon_pokemon_progress WHERE pokemon_individual_id = $1 FOR UPDATE",
        [member.individualId],
      );
      assertActive();
      if (progress.rows.length > 0 &&
          Number(progress.rows[0]!.owner_player_id) !== member.playerId)
        throw new Error("dungeon-coop-progress-owner-mismatch");
      const admission = await this.expeditionAdmissionLocked(client, member.playerId, ticket.stageId);
      assertActive();
      if (admission !== "allowed") throw new Error("dungeon-coop-stage-locked");
      verified.set(member.playerId, {
        playerId: member.playerId, individualId: member.individualId, speciesId,
      });
    }
    assertActive();
    return members.map(member => verified.get(member.playerId)!);
  }

  /** Read-only three-trainer preflight, not permission to enter gameplay. */
  public async checkCoopAdmission(
    ticket: DungeonRescueInstanceTicket,
    isAdmissionActive: () => boolean,
  ): Promise<readonly TrustedDungeonCoopPokemon[]> {
    const assertActive = (): void => {
      if (!isAdmissionActive()) throw new Error("dungeon-coop-admission-session-stale");
    };
    assertActive();
    return this.transaction(
      client => this.verifyCoopTicket(client, ticket, assertActive),
      assertActive,
    );
  }

  /**
   * Begin a single active run. Progress is keyed by Pokémon identity and
   * never written to world Pokémon HP, EXP, EVs, PP or inventory.
   */
  /**
   * Trusted initial snapshot builder shared by local and distributed Dungeon.
   * The caller MUST already hold the player's PostgreSQL row lock in this
   * transaction. It does not insert a dungeon_runs row.
   */
  public async buildInitialRunForDistributedAdmission(
    client: PoolClient, playerId: number, individualId: string,
    isAdmissionActive: () => boolean, stageId?: string,
  ): Promise<DungeonRun> {
    validPlayerId(playerId);
    const stage = stageId === undefined ? undefined : dungeonStage(stageId);
    if (stageId !== undefined && !stage) throw new RangeError("invalid-dungeon-stage");
    if (!validPokemonIndividualId(individualId)) throw new RangeError("invalid-dungeon-pokemon-id");
    if (!isAdmissionActive()) throw new Error("dungeon-admission-session-stale");
    const speciesId = await this.ownedPokemon(client, playerId, individualId);
    const active = await client.query<RunRow>(
      "SELECT run_id, pokemon_individual_id, revision, run_json, status FROM dungeon_runs WHERE player_id = $1 AND status = 'active' FOR UPDATE",
      [playerId],
    );
    if (active.rows.length > 0) throw new Error("dungeon-run-already-active");
    const coop = await client.query(
      "SELECT 1 FROM dungeon_coop_members WHERE player_id = $1 AND active = TRUE LIMIT 1",
      [playerId],
    );
    if (coop.rows.length > 0) throw new Error("dungeon-coop-run-already-active");
    if (stage) {
      const admission = await this.expeditionAdmissionLocked(client, playerId, stage.id);
      if (!isAdmissionActive()) throw new Error("dungeon-admission-session-stale");
      if (admission !== "allowed") throw new Error("dungeon-stage-locked");
    }
    await client.query(`
INSERT INTO dungeon_pokemon_progress(pokemon_individual_id, owner_player_id, dungeon_level)
VALUES ($1, $2, 1) ON CONFLICT (pokemon_individual_id) DO NOTHING
`, [individualId, playerId]);
    const saved = await client.query<ProgressRow>(`
SELECT owner_player_id, dungeon_level, dungeon_experience, stats_json
FROM dungeon_pokemon_progress WHERE pokemon_individual_id = $1 FOR UPDATE
`, [individualId]);
    const progress = saved.rows[0];
    if (!progress || Number(progress.owner_player_id) !== playerId)
      throw new Error("dungeon-pokemon-trade-progress-pending");
    await this.lockStarter(client, playerId, individualId);
    const created = await this.compute.beginSolo({
      runId: randomUUID(), seed: randomInt(0, 0x7fffffff),
      ...(stage ? { stageId: stage.id } : { floors: 3 }),
      pokemon: { individualId, speciesId },
    });
    const run: DungeonRun = { ...created, hero: restoreDungeonHero(created.hero, progress) };
    if (!isAdmissionActive()) throw new Error("dungeon-admission-session-stale");
    return run;
  }

  public async begin(
    playerId: number, individualId: string,
    isAdmissionActive: () => boolean,
    stageId?: string,
  ): Promise<DungeonRun> {
    validPlayerId(playerId);
    if (stageId !== undefined && !dungeonStage(stageId))
      throw new RangeError("invalid-dungeon-stage");
    if (!validPokemonIndividualId(individualId)) throw new RangeError("invalid-dungeon-pokemon-id");
    if (!isAdmissionActive()) throw new Error("dungeon-admission-session-stale");
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      if (!isAdmissionActive()) throw new Error("dungeon-admission-session-stale");
      const run = await this.buildInitialRunForDistributedAdmission(
        client, playerId, individualId, isAdmissionActive, stageId,
      );
      await client.query(`
INSERT INTO dungeon_runs(run_id, player_id, pokemon_individual_id, run_json, revision, status)
VALUES ($1, $2, $3, $4::jsonb, $5, $6)
`, [run.runId, playerId, individualId, JSON.stringify(run), run.revision, run.status]);
      if (!isAdmissionActive()) throw new Error("dungeon-admission-session-stale");
      return run;
    }, () => {
      if (!isAdmissionActive()) throw new Error("dungeon-admission-session-stale");
    });
  }

  /**
   * Read-only roster inspection can omit the callback. Session-bound recovery
   * MUST supply it; the same lease is checked after each awaited DB boundary
   * and immediately before COMMIT.
   */
  public async resume(
    playerId: number, isResumeActive?: () => boolean,
  ): Promise<DungeonRun | null> {
    validPlayerId(playerId);
    const assertSession = (): void => {
      if (isResumeActive && !isResumeActive())
        throw new Error("dungeon-resume-session-stale");
    };
    assertSession();
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      assertSession();
      const result = await client.query<RunRow>(`
SELECT run_id, pokemon_individual_id, revision, run_json, status
FROM dungeon_runs WHERE player_id = $1 AND status = 'active' FOR UPDATE
`, [playerId]);
      assertSession();
      const row = result.rows[0];
      if (!row) return null;
      await this.ownedPokemon(client, playerId, row.pokemon_individual_id);
      assertSession();
      return restoreRun(row);
    }, assertSession);
  }

  /**
   * Close precisely one owned, active expedition without stepping the engine,
   * granting loot or modifying Pokémon progress. Only the authenticated trainer
   * ID, run UUID and last observed revision are accepted.
   *
   * This is deliberately tolerant of corrupted floor snapshots: abandoning a
   * broken save must still let the owner recover normal world access. Trainer
   * row + run row locks serialize against admission and turns. A duplicate
   * retry at the same expected revision returns the already-committed result.
   * Never treats a previously finished run as permission to cancel a new one.
   */
  public async abandon(
    playerId: number, runId: string, expectedRevision: number,
    isAbandonActive: () => boolean,
  ): Promise<DungeonAbandonResult> {
    validPlayerId(playerId);
    if (!validPokemonIndividualId(runId)) throw new RangeError("invalid-dungeon-run-id");
    if (!integerIn(expectedRevision, 0, 1_999_999_999))
      throw new RangeError("invalid-dungeon-revision");
    const assertSession = (): void => {
      if (!isAbandonActive()) throw new Error("dungeon-abandon-session-stale");
    };
    assertSession();
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      assertSession();
      const selected = await client.query<RunRow>(`
SELECT run_id, pokemon_individual_id, revision, run_json, status
FROM dungeon_runs WHERE run_id = $1 AND player_id = $2 FOR UPDATE
`, [runId, playerId]);
      assertSession();
      const row = selected.rows[0];
      if (!row) throw new Error("dungeon-run-not-found");
      if (row.status === "abandoned" && row.revision === expectedRevision + 1)
        return { runId, revision: row.revision, status: "abandoned",
          alreadyAbandoned: true };
      if (row.status !== "active") throw new Error("dungeon-run-not-active");
      if (row.revision !== expectedRevision)
        throw new Error("dungeon-abandon-revision-stale");

      // Atomic JSON/column status transition. No reducer, level/EXP update,
      // loot transfer, party/PC mutation or duplicate exit reward is possible.
      const revision = row.revision + 1;
      const updated = await client.query(`
UPDATE dungeon_runs
SET run_json = run_json || jsonb_build_object('status', 'abandoned', 'revision', $3::integer),
    revision = $3, status = 'abandoned', updated_at = NOW()
WHERE run_id = $1 AND player_id = $2 AND status = 'active' AND revision = $4
`, [runId, playerId, revision, expectedRevision]);
      if (updated.rowCount !== 1) throw new Error("dungeon-concurrent-revision");
      assertSession();
      return { runId, revision, status: "abandoned", alreadyAbandoned: false };
    }, assertSession);
  }

  /**
   * Exactly one revision per accepted turn, under a row lock and CAS update.
   * Invalid / stale commands leave both the run and progress untouched.
   */
  public async advance(
    playerId: number, runId: string, action: DungeonAction,
    isTurnActive: () => boolean,
  ): Promise<DungeonStepResult> {
    validPlayerId(playerId);
    if (!validPokemonIndividualId(runId)) throw new RangeError("invalid-dungeon-run-id");
    if (!isTurnActive()) throw new Error("dungeon-turn-session-stale");
    return this.transaction(async client => {
      await this.lockPlayer(client, playerId);
      if (!isTurnActive()) throw new Error("dungeon-turn-session-stale");
      const selected = await client.query<RunRow>(`
SELECT run_id, pokemon_individual_id, revision, run_json, status
FROM dungeon_runs WHERE run_id = $1 AND player_id = $2 FOR UPDATE
`, [runId, playerId]);
      const row = selected.rows[0];
      if (!isTurnActive()) throw new Error("dungeon-turn-session-stale");
      if (!row) throw new Error("dungeon-run-not-found");
      const speciesId = await this.ownedPokemon(client, playerId, row.pokemon_individual_id);
      const run = restoreRun(row);
      if (run.hero.speciesId !== speciesId)
        throw new Error("dungeon-pokemon-species-changed");
      const result = await this.compute.stepSolo(run, action);
      if (!result.accepted) {
        if (!isTurnActive()) throw new Error("dungeon-turn-session-stale");
        return result;
      }
      const next = result.run;
      const updated = await client.query(`
UPDATE dungeon_runs
SET run_json = $3::jsonb, revision = $4, status = $5, updated_at = NOW()
WHERE run_id = $1 AND player_id = $2 AND revision = $6
`, [runId, playerId, JSON.stringify(next), next.revision, next.status, row.revision]);
      if (updated.rowCount !== 1) throw new Error("dungeon-concurrent-revision");
      const progress = await client.query(`
UPDATE dungeon_pokemon_progress
SET dungeon_level = $3, dungeon_experience = $4,
    stats_json = $5::jsonb, revision = revision + 1, updated_at = NOW()
WHERE pokemon_individual_id = $1 AND owner_player_id = $2
`, [row.pokemon_individual_id, playerId, next.hero.dungeonLevel,
        next.hero.dungeonExperience, progressStats(next.hero)]);
      if (progress.rowCount !== 1) throw new Error("dungeon-progress-owner-changed");
      // ROLLBACK both updates if the socket changes before the transaction commits.
      if (!isTurnActive()) throw new Error("dungeon-turn-session-stale");
      return result;
    }, () => {
      if (!isTurnActive()) throw new Error("dungeon-turn-session-stale");
    });
  }

  /**
   * Persist the complete team as one run, with three separate progression
   * records, in the SAME transaction that rechecks all trainers and unlocks.
   * Caller must already own all three authenticated world leases.
   * No public route calls this until cooperative login recovery is complete.
   */
  public async beginCoop(
    ticket: DungeonRescueInstanceTicket,
    isAdmissionActive: () => boolean,
  ): Promise<DungeonCoopExpedition> {
    const assertActive = (): void => {
      if (!isAdmissionActive()) throw new Error("dungeon-coop-admission-session-stale");
    };
    assertActive();
    return this.transaction(async client => {
      const pokemons = await this.verifyCoopTicket(client, ticket, assertActive);
      const progress = new Map<number, ProgressRow>();
      for (const member of pokemons) {
        await client.query(
          "INSERT INTO dungeon_pokemon_progress(pokemon_individual_id,owner_player_id,dungeon_level) " +
          "VALUES ($1,$2,1) ON CONFLICT (pokemon_individual_id) DO NOTHING",
          [member.individualId, member.playerId],
        );
        assertActive();
        const result = await client.query<ProgressRow>(
          "SELECT owner_player_id,dungeon_level,dungeon_experience,stats_json " +
          "FROM dungeon_pokemon_progress WHERE pokemon_individual_id=$1 FOR UPDATE",
          [member.individualId],
        );
        assertActive();
        const row = result.rows[0];
        if (!row || Number(row.owner_player_id) !== member.playerId)
          throw new Error("dungeon-coop-progress-owner-mismatch");
        progress.set(member.playerId, row);
      }
      const created = await this.compute.beginCoop(
        ticket.instanceId, ticket.seed, ticket.stageId, pokemons,
      );
      const heroes = created.heroes.map(hero => ({
        ...restoreDungeonHero(hero, progress.get(hero.playerId)!), playerId: hero.playerId,
      }));
      const expedition: DungeonCoopExpedition = {
        ...created, heroes, dungeon: { ...created.dungeon, hero: heroes[0]! },
      };
      await client.query(
        "INSERT INTO dungeon_coop_instances(instance_id,stage_id,snapshot_json,revision,status) " +
        "VALUES ($1,$2,$3::jsonb,$4,$5)",
        [ticket.instanceId, ticket.stageId, JSON.stringify(expedition),
          expedition.dungeon.revision, expedition.dungeon.status],
      );
      assertActive();
      // Insert in stable player order, but keep leader/hero order in the snapshot.
      for (const pokemon of [...pokemons].sort((a,b) => a.playerId - b.playerId)) {
        await client.query(
          "INSERT INTO dungeon_coop_members(instance_id,player_id,pokemon_individual_id,active) " +
          "VALUES ($1,$2,$3,TRUE)",
          [ticket.instanceId, pokemon.playerId, pokemon.individualId],
        );
        assertActive();
      }
      return expedition;
    }, assertActive);
  }

  /**
   * Every shared read/turn locks all three trainers in fixed ascending order
   * before locking the instance. No other team or solo run can race a trade.
   */
  private async lockedCoop(
    client: PoolClient,
    instanceId: string,
    playerId: number,
    assertActive: () => void,
  ): Promise<DungeonCoopExpedition> {
    const pending = await client.query<CoopMemberRow>(
      "SELECT instance_id,player_id,pokemon_individual_id,active " +
      "FROM dungeon_coop_members WHERE instance_id=$1 ORDER BY player_id",
      [instanceId],
    );
    assertActive();
    if (pending.rows.length !== 3 ||
        !pending.rows.some(member =>
          Number(member.player_id) === playerId && member.active))
      throw new Error("dungeon-coop-member-not-active");
    for (const member of pending.rows) {
      await this.lockPlayer(client, Number(member.player_id));
      assertActive();
    }
    const members = await client.query<CoopMemberRow>(
      "SELECT instance_id,player_id,pokemon_individual_id,active " +
      "FROM dungeon_coop_members WHERE instance_id=$1 ORDER BY player_id FOR UPDATE",
      [instanceId],
    );
    assertActive();
    if (members.rows.length !== 3 || members.rows.some(member => !member.active) ||
        !members.rows.some(member => Number(member.player_id) === playerId))
      throw new Error("dungeon-coop-roster-changed");
    const selected = await client.query<CoopInstanceRow>(
      "SELECT instance_id,stage_id,revision,status,snapshot_json " +
      "FROM dungeon_coop_instances WHERE instance_id=$1 FOR UPDATE",
      [instanceId],
    );
    assertActive();
    const row = selected.rows[0];
    if (!row || row.status !== "active")
      throw new Error("dungeon-coop-instance-not-active");
    const expedition = restoreCoopSnapshot(row, members.rows);
    for (const member of members.rows) {
      const speciesId = await this.ownedPokemon(
        client, Number(member.player_id), member.pokemon_individual_id,
      );
      assertActive();
      if (!expedition.heroes.some(hero =>
        hero.playerId === Number(member.player_id) &&
        hero.individualId === member.pokemon_individual_id &&
        hero.speciesId === speciesId))
        throw new Error("dungeon-coop-pokemon-ownership-drift");
    }
    return expedition;
  }

  /** Server-only recovery: reads the shared instance by authenticated trainer. */
  public async resumeCoop(
    playerId: number, isResumeActive: () => boolean,
  ): Promise<DungeonCoopExpedition | null> {
    validPlayerId(playerId);
    const assertActive = (): void => {
      if (!isResumeActive()) throw new Error("dungeon-coop-resume-session-stale");
    };
    assertActive();
    return this.transaction(async client => {
      const candidate = await client.query<{ instance_id: string }>(
        "SELECT instance_id FROM dungeon_coop_members " +
        "WHERE player_id=$1 AND active=TRUE",
        [playerId],
      );
      assertActive();
      if (!candidate.rows.length) return null;
      if (candidate.rows.length !== 1)
        throw new Error("dungeon-coop-duplicate-active-member");
      return this.lockedCoop(
        client, candidate.rows[0]!.instance_id, playerId, assertActive,
      );
    }, assertActive);
  }

  /** Shared CAS revision. A stale or rejected action writes NOTHING. */
  public async advanceCoop(
    playerId: number, instanceId: string, action: DungeonAction,
    isTurnActive: () => boolean,
  ): Promise<DungeonCoopStep> {
    validPlayerId(playerId);
    if (!validPokemonIndividualId(instanceId))
      throw new RangeError("invalid-dungeon-coop-instance-id");
    const assertActive = (): void => {
      if (!isTurnActive()) throw new Error("dungeon-coop-turn-session-stale");
    };
    assertActive();
    return this.transaction(async client => {
      const expedition = await this.lockedCoop(
        client, instanceId, playerId, assertActive,
      );
      const step = await this.compute.stepCoop(expedition, playerId, action);
      if (!step.accepted) return step;
      const next = step.expedition;
      const updated = await client.query(
        "UPDATE dungeon_coop_instances SET snapshot_json=$2::jsonb, " +
        "revision=$3,status=$4,updated_at=NOW() " +
        "WHERE instance_id=$1 AND revision=$5 AND status='active'",
        [instanceId, JSON.stringify(next), next.dungeon.revision,
          next.dungeon.status, expedition.dungeon.revision],
      );
      assertActive();
      if (updated.rowCount !== 1)
        throw new Error("dungeon-coop-concurrent-revision");
      // Mode-only progression. Never update party/PC/world Pokemon values.
      for (const hero of next.heroes) {
        const progress = await client.query(
          "UPDATE dungeon_pokemon_progress SET dungeon_level=$3, " +
          "dungeon_experience=$4,stats_json=$5::jsonb,revision=revision+1,updated_at=NOW() " +
          "WHERE pokemon_individual_id=$1 AND owner_player_id=$2",
          [hero.individualId, hero.playerId, hero.dungeonLevel,
            hero.dungeonExperience, progressStats(hero)],
        );
        assertActive();
        if (progress.rowCount !== 1)
          throw new Error("dungeon-coop-progress-owner-changed");
      }
      if (next.dungeon.status !== "active") {
        const closed = await client.query(
          "UPDATE dungeon_coop_members SET active=FALSE " +
          "WHERE instance_id=$1 AND active=TRUE",
          [instanceId],
        );
        assertActive();
        if (closed.rowCount !== 3)
          throw new Error("dungeon-coop-closure-incomplete");
      }
      return step;
    }, assertActive);
  }

  /**
   * Voluntary shared exit changes only persisted run status/revision.
   * The three individual world Pokémon and progression values remain intact.
   * Another trainer or stale client revision cannot abandon the party.
   */
  public async abandonCoop(
    playerId: number, instanceId: string, expectedRevision: number,
    isExitActive: () => boolean,
  ): Promise<{ readonly instanceId: string; readonly revision: number;
    readonly status: "abandoned" }> {
    validPlayerId(playerId);
    if (!validPokemonIndividualId(instanceId) ||
        !integerIn(expectedRevision, 0, 1_999_999_999))
      throw new RangeError("invalid-dungeon-coop-abandon");
    const assertActive = (): void => {
      if (!isExitActive()) throw new Error("dungeon-coop-abandon-session-stale");
    };
    assertActive();
    return this.transaction(async client => {
      const current = await this.lockedCoop(
        client, instanceId, playerId, assertActive,
      );
      if (current.dungeon.revision !== expectedRevision)
        throw new Error("dungeon-coop-abandon-stale");
      const revision = expectedRevision + 1;
      const snapshot: DungeonCoopExpedition = {
        ...current,
        dungeon: {
          ...current.dungeon, revision, status: "abandoned",
        },
      };
      const saved = await client.query(
        "UPDATE dungeon_coop_instances SET snapshot_json=$2::jsonb, " +
        "revision=$3,status='abandoned',updated_at=NOW() " +
        "WHERE instance_id=$1 AND revision=$4 AND status='active'",
        [instanceId, JSON.stringify(snapshot), revision, expectedRevision],
      );
      assertActive();
      if (saved.rowCount !== 1)
        throw new Error("dungeon-coop-abandon-concurrent");
      const released = await client.query(
        "UPDATE dungeon_coop_members SET active=FALSE " +
        "WHERE instance_id=$1 AND active=TRUE",
        [instanceId],
      );
      assertActive();
      if (released.rowCount !== 3)
        throw new Error("dungeon-coop-abandon-members");
      return { instanceId, revision, status: "abandoned" };
    }, assertActive);
  }

}
