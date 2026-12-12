package main

import (
	"crypto/rand"
	"crypto/sha256"
	_ "embed"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"github.com/dop251/goja"
	"github.com/google/uuid"
	"math/big"
	"os"
)

//go:embed rules.js
var source string
var program = goja.MustCompile("rules.js", source, false)

type engine struct{ vm *goja.Runtime }

func newEngine() *engine {
	vm := goja.New()
	encodeJSON := func(value any) string {
		data, err := json.Marshal(value)
		if err != nil {
			panic(vm.NewGoError(err))
		}
		return string(data)
	}
	vm.Set("nativeDungeonLayout", func(seed int64, number int, dungeonID string, roomChance float64) string {
		return encodeJSON(generateDungeonLayout(seed, number, dungeonID, roomChance))
	})
	vm.Set("nativeTinyWoodsRescueLayout", func() string { return encodeJSON(tinyWoodsRescueLayout()) })
	vm.Set("nativeDungeonLiquid", func(raw string, seed int64, tileset, density int, kind string) string {
		var layout dungeonLayout
		if err := json.Unmarshal([]byte(raw), &layout); err != nil {
			panic(vm.NewGoError(err))
		}
		return encodeJSON(planDungeonLiquid(layout, seed, tileset, density, kind))
	})
	vm.Set("nativeDungeonDamage", func(rawAttack, attack, defense, level, multiplier, modifier, variance int64,
		teamMember, stab, waterSport, critical bool,
	) object {
		damage, base, err := calculateDungeonDamage(rawAttack, attack, defense, level, multiplier, modifier, variance,
			teamMember, stab, waterSport, critical)
		if err != nil {
			return object{"overflow": true}
		}
		return object{"damage": damage, "baseQ16": base}
	})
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
	return &engine{vm}
}
func (runtime *engine) call(name string, args ...any) (object, error) {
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
func (runtime *engine) expedition(save, cmd, main, first, revisit object) (object, object, object, object, error) {
	invalid := func(code string) (object, object, object, object, error) { return failure(code), nil, nil, nil, nil }
	failed := func(err error) (object, object, object, object, error) { return nil, nil, nil, nil, err }
	kind := str(cmd, "kind")
	request := object{"kind": "expedition", "version": 1, "requestId": cmd["requestId"], "action": "state"}
	if kind == "expedition" {
		decoded := decodeExpeditionCommand(str(cmd, "command"))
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
	done := save["story"] == float64(11) && str(save, "teamName") != ""
	caveDone := save["cave"] == float64(5)
	if main != nil && !(main["status"] == "cleared" && ((main["dungeonId"] == "tiny-woods" && !done) || (main["dungeonId"] == "thunderwave-cave" && !caveDone))) {
		if done && ((main["dungeonId"] == "tiny-woods" && main["status"] == "cleared") || first["status"] == "cleared") {
			stages = append(stages, "tiny-woods")
		}
		if caveDone && main["dungeonId"] == "thunderwave-cave" && main["status"] == "cleared" {
			stages = append(stages, "thunderwave-cave")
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
		if !allowed {
			return invalid("REVISIT_LOCKED")
		}
		run, err = runtime.call("beginCampaignRevisit", save, main, cmd["stage"])
		replay = true
	case "next-expedition":
		if !done || main["status"] != "cleared" || main["dungeonId"] != "tiny-woods" {
			return invalid("NEXT_RESCUE_LOCKED")
		}
		first = main
		run, err = runtime.call("beginThunderwaveExpedition", save, first)
	case "retry-expedition":
		if main["status"] != "fainted" && main["status"] != "abandoned" {
			return invalid("RETRY_REJECTED")
		}
		if main["dungeonId"] == "thunderwave-cave" {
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
	hero, _ := run["hero"].(object)
	if hero["individualId"] != save["id"] || hero["speciesId"] != save["hero"] {
		return invalid("NOT_FOUND")
	}
	result, err := runtime.call("applyCampaignExpedition", run, request)
	if err != nil {
		return failed(err)
	}
	updated := result["run"].(object)
	event := result["event"].(object)
	event["campaignReplay"] = replay
	event["revisitStages"] = stages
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
