package expedition

import (
	"crypto/rand"
	"crypto/sha256"
	_ "embed"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"math/big"
	"os"
	"github.com/dop251/goja"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
	"github.com/google/uuid"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combat"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combatdata"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/layout"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/recruitment"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/tactics"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/iq"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/items"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/protocol"
)

type object = protocol.Object

//go:embed rules.js
var source string
var program = goja.MustCompile("rules.js", source, false)

type Engine struct{ vm *goja.Runtime }

func New() *Engine {
	vm := goja.New()
	encodeJSON := func(value any) string {
		data, err := json.Marshal(value)
		if err != nil {
			panic(vm.NewGoError(err))
		}
		return string(data)
	}
	vm.Set("nativeDungeonLayout", func(seed int64, number int, dungeonID string, roomChance float64) string {
		return encodeJSON(layout.Generate(seed, number, dungeonID, roomChance))
	})
	vm.Set("nativeTinyWoodsRescueLayout", func() string { return encodeJSON(layout.TinyWoodsRescue()) })
	vm.Set("nativeDungeonLiquid", func(raw string, seed int64, tileset, density int, kind string) string {
		var floor layout.Layout
		if err := json.Unmarshal([]byte(raw), &floor); err != nil {
			panic(vm.NewGoError(err))
		}
		return encodeJSON(layout.PlanLiquid(floor, seed, tileset, density, kind))
	})
	vm.Set("nativeDungeonDamage", func(rawAttack, attack, defense, level, multiplier, modifier, variance int64,
		teamMember, stab, waterSport, critical, lowHPBoost bool,
	) object {
		damage, base, err := combat.CalculateDamageWithAbility(rawAttack, attack, defense, level, multiplier, modifier, variance,
			teamMember, stab, waterSport, critical, lowHPBoost)
		if err != nil {
			return object{"overflow": true}
		}
		return object{"damage": damage, "baseQ16": base}
	})
	vm.Set("nativeCrossableTerrain", mechanics.CrossableTerrain)
	vm.Set("nativeCanOccupyTerrain", mechanics.CanOccupyTerrain)
	vm.Set("nativeAutonomousMovement", mechanics.AutonomousMovement)
	vm.Set("nativeSpeedStage", mechanics.SpeedStage)
	vm.Set("nativeTickSpeed", mechanics.TickSpeed)
	vm.Set("nativeSpeedDuration", mechanics.SpeedDuration)
	vm.Set("nativeChainCount", mechanics.ChainCount)
	vm.Set("nativeChainModifier", mechanics.ChainModifier)
	vm.Set("nativeChargeImmediate", mechanics.ChargeImmediate)
	vm.Set("nativeChargeReleaseMultiplier", mechanics.ChargeReleaseMultiplier)
	vm.Set("nativeResidualInterval", mechanics.ResidualInterval)
	vm.Set("nativeResidualDamage", mechanics.ResidualDamage)
	vm.Set("nativeAccuracyCheck", mechanics.AccuracyCheck)
	vm.Set("nativeStageMultiplier", mechanics.StageMultiplier)
	vm.Set("nativeCanApplyStatus", mechanics.CanApplyStatus)
	vm.Set("nativeAbilityBlocksStatus", mechanics.AbilityBlocksStatus)
	vm.Set("nativeSecondaryEffect", mechanics.SecondaryEffect)
	vm.Set("nativeBlocksGroundDamage", mechanics.BlocksGroundDamage)
	vm.Set("nativeLowHPTypeBoost", mechanics.LowHPTypeBoost)
	vm.Set("nativeProtectsStats", mechanics.ProtectsStats)
	vm.Set("nativeDefensiveTypeMultiplier", mechanics.DefensiveTypeMultiplier)
	vm.Set("nativeWonderGuardBlocks", mechanics.WonderGuardBlocks)
	vm.Set("nativeWonderGuardRegularDamage", mechanics.WonderGuardRegularDamage)
	vm.Set("nativePreventsCritical", mechanics.PreventsCritical)
	vm.Set("nativeOffensiveStat", mechanics.OffensiveStat)
	vm.Set("nativeHustleEvasion", mechanics.HustleEvasion)
	vm.Set("nativeHasPowerAbility", mechanics.HasPowerAbility)
	vm.Set("nativeHasLiquidOoze", mechanics.HasLiquidOoze)
	vm.Set("nativeRoughSkinDamage", mechanics.RoughSkinDamage)
	vm.Set("nativeContactFlags", mechanics.ContactFlags)
	vm.Set("nativeContactEligible", mechanics.ContactEligible)
	vm.Set("nativeContactReactionFlags", mechanics.ContactReactionFlags)
	vm.Set("nativeCuteCharmTriggers", mechanics.CuteCharmTriggers)
	vm.Set("nativeBlocksInfatuation", mechanics.BlocksInfatuation)
	vm.Set("nativeSynchronizeEligible", mechanics.SynchronizeEligible)
	vm.Set("nativeSynchronizeSourceActive", mechanics.SynchronizeSourceActive)
	vm.Set("nativeAbsorbsElement", mechanics.AbsorbsElement)
	vm.Set("nativeFlashFireImmune", mechanics.FlashFireImmune)
	vm.Set("nativeEarlyBirdSleepTurns", mechanics.EarlyBirdSleepTurns)
	vm.Set("nativeHasPressure", mechanics.HasPressure)
	vm.Set("nativeHasLightningRod", mechanics.HasLightningRod)
	vm.Set("nativeShedSkinTriggers", mechanics.ShedSkinTriggers)
	vm.Set("nativePressureRemainingPP", mechanics.PressureRemainingPP)
	vm.Set("nativeTrappingContact", mechanics.TrappingContact)
	vm.Set("nativeFlashFireNextBoost", mechanics.FlashFireNextBoost)
	vm.Set("nativeFlashFireAttackStage", mechanics.FlashFireAttackStage)
	vm.Set("nativeBlocksSoundMove", mechanics.BlocksSoundMove)
	vm.Set("nativeBlocksDirectKO", mechanics.BlocksDirectKO)
	vm.Set("nativeStatusDuration", func(status string, roll int) int {
		duration, ok := mechanics.StatusDuration(status, roll)
		if !ok { panic(vm.NewTypeError("invalid-red-status-duration")) }
		return duration
	})
	vm.Set("nativeStatusRemaining", func(turns int) int {
		remaining, _, _ := mechanics.StatusCounter(turns)
		return remaining
	})
	vm.Set("nativeParalysisCounter", func(turns int) object {
		remaining, attack, movement, ended := mechanics.ParalysisCounter(turns)
		return object{"remaining": remaining, "attack": attack, "movement": movement, "ended": ended}
	})
	vm.Set("nativeDamageTick", func(hp, countdown, interval, amount int, frozen bool) object {
		next, damage := mechanics.DamageTick(hp, countdown, interval, amount, frozen)
		return object{"next": next, "damage": damage}
	})
	vm.Set("nativeBoundedHealing", mechanics.BoundedHealing)
	vm.Set("nativeIsPhysical", mechanics.IsPhysical)
	vm.Set("nativeNaturePowerMove", mechanics.NaturePowerMove)
	vm.Set("nativeTypeEffect", func(move, first, second string, exposed bool) object {
		effect, multiplier := mechanics.TypeEffect(move, first, second, exposed)
		return object{"effectiveness": effect, "multiplierQ16": multiplier}
	})
	vm.Set("nativeClampStage", mechanics.ClampStage)
	vm.Set("nativeBasicDamage", mechanics.BasicDamage)
	vm.Set("nativeChargeTerrainAllowed", mechanics.ChargeTerrainAllowed)
	vm.Set("nativeChargeHitPolicy", mechanics.ChargeHitPolicy)
	vm.Set("nativeDirection", mechanics.Direction)
	vm.Set("nativeMagnitudeSample", mechanics.MagnitudeSample)
	vm.Set("nativeCompanionRecovery", mechanics.CompanionRecovery)
	vm.Set("nativeGrowVitals", mechanics.GrowVitals)
	vm.Set("nativeSpeedCanAct", mechanics.SpeedCanAct)
	vm.Set("nativeNextSpeedPhase", mechanics.NextSpeedPhase)
	vm.Set("nativeMultiplyQ8", mechanics.MultiplyQ8)
	vm.Set("nativeConfusionSkipsAttack", mechanics.ConfusionSkipsAttack)
	vm.Set("nativeSecondaryParalysis", mechanics.SecondaryParalysis)
	vm.Set("makeUUID", uuid.NewString)
	vm.Set("randomSeed", func(low, high int64) int64 {
		value, err := rand.Int(rand.Reader, big.NewInt(high-low))
		if err != nil {
			panic(vm.NewGoError(err))
		}
		return low + value.Int64()
	})
	vm.Set("digestHex", func(input string) string { hash := sha256.Sum256([]byte(input)); return hex.EncodeToString(hash[:]) })
	vm.Set("digestNumber", func(input string) uint32 {
		hash := sha256.Sum256([]byte(input))
		return binary.LittleEndian.Uint32(hash[:4])
	})
	catalogs := map[string]string{}
	for _, kind := range []string{"SPECIES", "MOVES", "MOVEMENT", "COMBAT_TYPES", "COMBAT_WEIGHTS"} {
		key := "MONDRIA_PMD_" + kind + "_JSON"
		if path := os.Getenv(key); path != "" {
			catalogs[key] = path
		}
	}
	// Lazy loading preserves legacy campaigns when no ROM catalog is configured.
	// Once read, the immutable native catalog pins the exact bytes for this engine.
	var red *progression.Catalog
	getRed := func() *progression.Catalog {
		if red == nil {
			path := catalogs["MONDRIA_PMD_SPECIES_JSON"]
			if path == "" { panic(vm.NewTypeError("missing-red-catalog")) }
			loaded, err := progression.Shared(path)
			if err != nil { panic(vm.NewGoError(err)) }
			red = loaded
		}
		return red
	}
	vm.Set("nativeRedOrdinaryOffer",func(raw string)string{
		var input struct {
		 Admission recruitment.Admission
		 Member recruitment.Member
		 Eligibility recruitment.Eligibility
		 TemporaryInArea,LeaderLevel,Roll int
		}
		if err:=json.Unmarshal([]byte(raw),&input);err!=nil{panic(vm.NewGoError(err))}
		input.Member.ID=uuid.NewString()
		offer,err:=recruitment.OfferFromDefeat(getRed(),input.Admission,input.Member,input.Eligibility,input.TemporaryInArea,input.LeaderLevel,input.Roll)
		if err!=nil{panic(vm.NewGoError(err))}
		return encodeJSON(offer)
	})
	vm.Set("nativeRedAcceptOrdinary",func(raw string,accept bool,nickname string)string{
		var input struct{Admission recruitment.Admission;Offer recruitment.Offer}
		if err:=json.Unmarshal([]byte(raw),&input);err!=nil{panic(vm.NewGoError(err))}
		_,member,err:=recruitment.AcceptOffer(getRed(),input.Admission.Owned,input.Offer,accept,nickname)
		if err!=nil{panic(vm.NewGoError(err))}
		return encodeJSON(member)
	})
	vm.Set("nativeRedCatalogDigest", func() string { return getRed().Digest() })
	vm.Set("nativeRedSpecies", func(id int, byDex bool) string {
		p, err := getRed().Metadata(id, byDex)
		if err != nil { panic(vm.NewGoError(err)) }
		return encodeJSON(p)
	})
	vm.Set("nativeRedProgressAt", func(id, level int) string {
		p, err := getRed().At(id, level)
		if err != nil { panic(vm.NewGoError(err)) }
		return encodeJSON(p)
	})
	vm.Set("nativeRedExpBounds", func(id, level int) string {
		b, err := getRed().Bounds(id, level)
		if err != nil { panic(vm.NewGoError(err)) }
		return encodeJSON(b)
	})
	vm.Set("nativeRedAward", func(id int, raw string, gained int) string {
		var p progression.Progress
		if err := json.Unmarshal([]byte(raw), &p); err != nil { panic(vm.NewGoError(err)) }
		next, err := getRed().Award(id, p, gained)
		if err != nil { panic(vm.NewGoError(err)) }
		return encodeJSON(next)
	})
	vm.Set("nativeRedEnemyExperience", func(base, level int, method string) int {
		xp, err := progression.EnemyExperience(base, level, method)
		if err != nil { panic(vm.NewGoError(err)) }
		return xp
	})
	var moves *combatdata.Catalog
	getMoves := func() *combatdata.Catalog {
		if moves == nil {
			c, err := combatdata.Shared(catalogs["MONDRIA_PMD_MOVES_JSON"], catalogs["MONDRIA_PMD_COMBAT_TYPES_JSON"], catalogs["MONDRIA_PMD_COMBAT_WEIGHTS_JSON"], getRed())
			if err != nil { panic(vm.NewGoError(err)) }
			moves = c
		}
		return moves
	}
	vm.Set("nativeRedCombatDigests", func() string { return encodeJSON(getMoves().Digests()) })
	vm.Set("nativeRedMove", func(id int) string {
		row, err := getMoves().Move(id)
		if err != nil { panic(vm.NewGoError(err)) }
		return row
	})
	vm.Set("nativeRedLearnset", func(id int) string {
		row, err := getMoves().Learnset(id)
		if err != nil { panic(vm.NewGoError(err)) }
		return row
	})
	vm.Set("nativeRedTypes", func(id int) string {
		pair, err := getMoves().Types(id)
		if err != nil { panic(vm.NewGoError(err)) }
		return encodeJSON(pair)
	})
	vm.Set("nativeRedWeight", func(id int) int {
		weight, err := getMoves().Weight(id)
		if err != nil { panic(vm.NewGoError(err)) }
		return weight
	})
	vm.Set("nativeRedLearnedBetween", func(id, from, to, iq int) string {
		rows, err := getMoves().LearnedBetween(id, from, to, iq)
		if err != nil { panic(vm.NewGoError(err)) }
		return encodeJSON(rows)
	})
	vm.Set("nativeRedInitialMoves", func(id int) string {
		rows, err := getMoves().Initial(id)
		if err != nil { panic(vm.NewGoError(err)) }
		return encodeJSON(rows)
	})
	vm.Set("nativeRedDecideLearning", func(id, level int, raw string, moveID, replaceSlot, points int) string {
		var state combatdata.LearningState
		if err := json.Unmarshal([]byte(raw), &state); err != nil { panic(vm.NewGoError(err)) }
		next, accepted, err := getMoves().DecideLearningWithIQ(id, level, points, state, moveID, replaceSlot)
		if err != nil { panic(vm.NewGoError(err)) }
		return encodeJSON(object{"accepted":accepted,"state":next})
	})
	vm.Set("nativeRedSetAIEnabled", func(raw, disabledRaw string, id int, enabled bool) string {
		var slots []combatdata.Slot
		var disabled []int
		if err := json.Unmarshal([]byte(raw), &slots); err != nil { panic(vm.NewGoError(err)) }
		if err := json.Unmarshal([]byte(disabledRaw), &disabled); err != nil { panic(vm.NewGoError(err)) }
		next, accepted, err := combatdata.SetAIEnabled(slots, disabled, id, enabled)
		if err != nil { panic(vm.NewGoError(err)) }
		return encodeJSON(object{"accepted":accepted,"disabled":next})
	})
	vm.Set("nativeRedTactics", func(level int) string { return encodeJSON(tactics.Available(level)) })
	vm.Set("nativeRedTacticAllowed", func(id, level int) bool { return tactics.Allowed(tactics.ID(id),level) })
	vm.Set("nativeRedTacticPolicy", func(id,level,hp,maxHP int) string {
		policy,err:=tactics.Evaluate(tactics.ID(id),level,hp,maxHP)
		if err!=nil{panic(vm.NewGoError(err))}
		return encodeJSON(policy)
	})
	readIQ := func(raw string) iq.State {
		var state iq.State
		if err:=json.Unmarshal([]byte(raw),&state);err!=nil{panic(vm.NewGoError(err))}
		if err:=state.Validate();err!=nil{panic(vm.NewGoError(err))}
		return state
	}
	readSeedBag:=func(raw string)[]items.Stack{
        var bag []items.Stack
        if err:=json.Unmarshal([]byte(raw),&bag);err!=nil{panic(vm.NewGoError(err))}
        return bag
    }
    vm.Set("nativeRedLinkChain",func(raw string,mask,head int)string{
        var ids []int
        if err:=json.Unmarshal([]byte(raw),&ids);err!=nil{panic(vm.NewGoError(err))}
        slots,err:=combatdata.Chain(ids,mask,head)
        if err!=nil{return "null"}
        return encodeJSON(slots)
    })
    vm.Set("nativeRedPruneLinks",func(raw string,mask int)int{
        var slots []combatdata.Slot
        if err:=json.Unmarshal([]byte(raw),&slots);err!=nil{panic(vm.NewGoError(err))}
        next,err:=combatdata.PruneLinks(slots,mask);if err!=nil{panic(vm.NewGoError(err))}
        return next
    })
    vm.Set("nativeRedValidLinks",func(raw string,mask int)bool{
        var ids []int
        if json.Unmarshal([]byte(raw),&ids)!=nil{return false}
        return combatdata.ValidateLinks(ids,mask)==nil
    })
    vm.Set("nativeRedInventorySize",func()int{return items.InventorySize})
    vm.Set("nativeRedGroundExchange",func(raw,ground,action,kind string,capacity int)string{return encodeJSON(items.GroundExchange(readSeedBag(raw),ground,action,kind,capacity))})
    vm.Set("nativeRedHeldSeedExchange",func(raw,held,kind string,capacity int)string{return encodeJSON(items.Exchange(readSeedBag(raw),held,kind,capacity))})
    vm.Set("nativeRedHeldSeedRevive",func(raw,held string,itemMaster bool)string{return encodeJSON(items.Revive(readSeedBag(raw),held,itemMaster))})
    vm.Set("nativeRedIQDefault",func()string{return encodeJSON(iq.Default())})
	vm.Set("nativeRedIQChoices",func(raw string)string{
		rows,err:=readIQ(raw).Choices();if err!=nil{panic(vm.NewGoError(err))}
		return encodeJSON(rows)
	})
	vm.Set("nativeRedIQSet",func(raw string,id int,enabled bool)string{
		next,accepted,err:=readIQ(raw).Set(id,enabled);if err!=nil{panic(vm.NewGoError(err))}
		return encodeJSON(object{"state":next,"accepted":accepted})
	})
	vm.Set("nativeRedEatGummi",func(raw string,pmdID,itemID int)string{
		types,err:=getMoves().Types(pmdID);if err!=nil{panic(vm.NewGoError(err))}
		meal,err:=iq.Eat(readIQ(raw),types,itemID);if err!=nil{panic(vm.NewGoError(err))}
		return encodeJSON(meal)
	})
	vm.Set("nativeRedFloorGummi",iq.FloorGummi)
	vm.Set("nativeRedIQAccuracy",iq.Accuracy)
	vm.Set("nativeRedIQDuration",iq.StatusTurns)
	vm.Set("nativeRedIQHunger",iq.Hunger)
	vm.Set("nativeRedIQIntegrated",iq.Integrated)
	vm.Set("process", object{"env": catalogs})
	vm.Set("readCatalog", func(path string) string {
		for _, allowed := range catalogs {
			if path == allowed {
				data, err := os.ReadFile(path)
				if err != nil {
					panic(vm.NewGoError(err))
				}
				return string(data)
			}
		}
		panic(vm.NewTypeError("unknown catalog"))
	})
	if _, err := vm.RunProgram(program); err != nil {
		panic(err)
	}
	return &Engine{vm}
}
func (runtime *Engine) call(name string, args ...any) (object, error) {
	data, err := json.Marshal(args)
	if err != nil {
		return nil, err
	}
	runtime.vm.Set("payload", string(data))
	result, err := runtime.vm.RunString("JSON.stringify(rules." + name + "(...JSON.parse(payload)))")
	if err != nil {
		return nil, err
	}
	if goja.IsUndefined(result) {
		return nil, nil
	}
	var value object
	err = json.Unmarshal([]byte(result.String()), &value)
	return value, err
}
func (runtime *Engine) Expedition(save, cmd, main, first, revisit object) (object, object, object, object, error) {
	invalid := func(code string) (object, object, object, object, error) { return protocol.Failure(code), nil, nil, nil, nil }
	failed := func(err error) (object, object, object, object, error) { return nil, nil, nil, nil, err }
	kind := protocol.Str(cmd, "kind")
	request := object{"kind": "expedition", "version": 1, "requestId": cmd["requestId"], "action": "state"}
	if kind == "expedition" {
		decoded := DecodeCommand(protocol.Str(cmd, "command"))
		if decoded == nil {
			return invalid("INVALID_COMMAND")
		}
		request = decoded
	}
	replay := revisit["status"] == "active"
	run := main
	if replay {
		run = revisit
	}
	if kind != "expedition" || request["action"] != "state" {
		if run == nil || run["runId"] != cmd["runId"] {
			return invalid("NOT_FOUND")
		}
	}
	if replay && kind != "expedition" {
		return invalid("REVISIT_LOCKED")
	}
	stages := []string{}
	done := save["story"] == float64(11) && protocol.Str(save, "teamName") != ""
	caveDone := save["cave"] == float64(5)
	if main != nil && !(main["status"] == "cleared" && ((main["dungeonId"] == "tiny-woods" && !done) || (main["dungeonId"] == "thunderwave-cave" && !caveDone))) {
		if done && ((main["dungeonId"] == "tiny-woods" && main["status"] == "cleared") || first["status"] == "cleared") {
			stages = append(stages, "tiny-woods")
		}
		if caveDone && (main["dungeonId"] == "thunderwave-cave" || main["dungeonId"] == "mt-steel") && main["status"] == "cleared" {
			stages = append(stages, "thunderwave-cave")
		}
		if main["dungeonId"] == "mt-steel" && main["status"] == "cleared" {
			if save["steelStep"] == float64(7) {
				stages = append(stages, "mt-steel")
			} else {
				stages = []string{}
			}
		}
	}
	var err error
	switch kind {
	case "revisit-expedition":
		allowed := false
		for _, stage := range stages {
			if stage == cmd["stage"] {
				allowed = true
			}
		}
		if !allowed || main["dungeonId"] == "mt-steel" && main["status"] == "cleared" && save["steelStep"] != float64(7) {
			return invalid("REVISIT_LOCKED")
		}
		run, err = runtime.call("beginCampaignRevisit", save, main, cmd["stage"])
		replay = true
	case "next-expedition":
		if !done || main["status"] != "cleared" {
			return invalid("NEXT_RESCUE_LOCKED")
		}
		switch main["dungeonId"] {
		case "tiny-woods":
			first = main
			run, err = runtime.call("beginThunderwaveExpedition", save, first)
		case "thunderwave-cave":
			if !caveDone { return invalid("NEXT_RESCUE_LOCKED") }
			run, err = runtime.call("beginMtSteelExpedition", save, main)
		default:
			return invalid("NEXT_RESCUE_LOCKED")
		}
	case "retry-expedition":
		if main["status"] != "fainted" && main["status"] != "abandoned" {
			return invalid("RETRY_REJECTED")
		}
		if main["dungeonId"] == "mt-steel" {
			if !done || !caveDone { return invalid("RETRY_REJECTED") }
			run, err = runtime.call("beginMtSteelExpedition", save, main)
		} else if main["dungeonId"] == "thunderwave-cave" {
			run, err = runtime.call("beginThunderwaveExpedition", save, first)
		} else {
			run, err = runtime.call("beginCampaignExpedition", save, randomInt(), uuid.NewString(), main)
		}
	case "expedition":
		if run == nil {
			run, err = runtime.call("beginCampaignExpedition", save)
		} else if replay {
			run, err = runtime.call("normalizeCampaignRevisit", run)
		} else {
			run, err = runtime.call("withStoryCompanion", run, save["partner"])
		}
	default:
		return invalid("INVALID_COMMAND")
	}
	if err != nil {
		return failed(err)
	}
	// The native reached flag selects the short re-fight only after the boss floor was reached.
	if kind == "retry-expedition" && main["dungeonId"] == "mt-steel" && (main["steelBossRetry"] == true || main["floorNumber"] == float64(9)) { run["steelBossRetry"] = true }
	hero, _ := run["hero"].(object)
	if hero["individualId"] != save["id"] || hero["speciesId"] != save["hero"] {
		return invalid("NOT_FOUND")
	}
	result, err := runtime.call("applyCampaignExpedition", run, request)
	if err != nil {
		return failed(err)
	}
	updated := result["run"].(object)
	if run["steelBossRetry"] == true { updated["steelBossRetry"] = true }
	event := result["event"].(object)
	event["campaignReplay"] = replay
	event["revisitStages"] = stages
	if replay && updated["status"]=="cleared" && updated["reserveActors"]!=nil {event["reserveResult"]=updated["reserveActors"]}
	// Distinguish the native story unlock from the still-unimplemented
	// additional combat actors. Never offer a recruit that cannot join the run.
	if view,ok:=event["view"].(object);ok {
		if updated["dungeonId"] == "mt-steel" {
			if updated["steelBossRetry"] == true { view["steelBossRetry"] = true }
			if e,ok:=updated["encounter"].(object);ok && e["id"]=="skarmory-intro" && e["step"]==float64(3) { view["steelBossBattle"]=true }
		}
		if nativeID,ok:=map[string]int{"tiny-woods":0,"thunderwave-cave":1,"mt-steel":2}[protocol.Str(updated,"dungeonId")];ok {
			if rule,ok:=recruitment.Dungeon(nativeID);ok{
				reason:="story-locked"
				if !rule.RecruitingEnabled{reason="dungeon-disabled"} else if save["steelStep"]==float64(7){reason="actor-support-pending"}
				enabled:=replay&&rule.RecruitingEnabled&&save["steelStep"]==float64(7)&&updated["ordinaryAdmission"]!=nil&&updated["status"]=="active"&&(updated["dungeonId"]=="thunderwave-cave"||updated["dungeonId"]=="mt-steel")
				if enabled{reason="ordinary-pilot"}
				view["recruitment"]=object{"enabled":enabled,"reason":reason,"entryMaxMembers":rule.EntryMaxMembers}
			}
		}
	}
	if replay {
		revisit = nil
		if updated["status"] == "active" {
			revisit = updated
		} else if updated["status"] == "cleared" {
			main, err = runtime.call("finishCampaignRevisit", main, updated)
		}
	} else {
		main = updated
	}
	return object{"kind": "expedition", "event": event}, main, first, revisit, err
}
func randomInt() int64 {
	value, err := rand.Int(rand.Reader, big.NewInt(2147483647))
	if err != nil {
		panic(err)
	}
	return value.Int64()
}
