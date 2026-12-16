package campaign

import (
	"context"
	"errors"
	"os"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/expedition"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/recruitment"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/protocol"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/town"
)

type object = protocol.Object

// Session owns the selected save and the per-connection expedition runtime.
type Session struct {
	town.Participant
	Town *town.Plaza
	challenge, deleting string
	expires time.Time
	engine *expedition.Engine
}

const fields = `jsonb_build_object('id',id,'hero',hero_species,'partner',partner_species,'heroName',hero_name,'partnerName',partner_name,'checkpoint',checkpoint,'createdAt',created_at,'teamName',team_name,'thunderwaveReward',thunderwave_reward,'reunionReward',reunion_reward,'story',post_rescue_step,'cave',thunderwave_step,'teamMoney',team_money,'thunderwaveCashSettled',thunderwave_cash_settled,'steelStep',mt_steel_step,'steelReward',mt_steel_reward,'sinisterStep',sinister_step,'sinisterClears',sinister_clears)`

var namePattern = regexp.MustCompile(`^[\pL\pN][\pL\pN .'-]*$`)

func validName(name string) bool {
	return name == strings.TrimSpace(name) && utf8.RuneCountInString(name) <= 16 && namePattern.MatchString(name)
}
func validSave(save object) bool {
	types := map[float64]string{1: "grass", 152: "grass", 252: "grass", 4: "fire", 155: "fire", 255: "fire", 7: "water", 158: "water", 258: "water", 25: "electric", 52: "normal", 54: "water", 66: "fighting", 104: "ground", 133: "normal", 300: "normal"}
	hero, _ := save["hero"].(float64)
	partner, _ := save["partner"].(float64)
	switch partner {
	case 1, 4, 7, 25, 152, 155, 158, 252, 255, 258:
	default:
		return false
	}
	return len(save) == 5 && types[hero] != "" && types[hero] != types[partner] && protocol.ValidID(protocol.Str(save, "id")) && validName(protocol.Str(save, "heroName")) && validName(protocol.Str(save, "partnerName"))
}
func (person *Session) Handle(ctx context.Context, cmd object) (object, error) {
	kind := protocol.Str(cmd, "kind")
	id := protocol.Str(cmd, "id")
	db := person.DB
	token := person.challenge
	person.challenge = ""
	if kind == "town" && person.Selected != "" {
		return person.Town.Accept(ctx, &person.Participant, protocol.Str(cmd, "command"))
	}
	person.Town.Leave(&person.Participant)
	switch kind {
	case "list":
		person.Selected = ""
		var saves []object
		err := db.QueryRow(ctx, `SELECT coalesce(jsonb_agg(item),'[]') FROM (SELECT `+fields+` AS item FROM`+persistence.CampaignTable+`WHERE account_id=$1 ORDER BY created_at,id LIMIT 20) AS records`, person.Owner).Scan(&saves)
		return object{"kind": "list", "saves": saves}, err
	case "confirm-delete":
		if person.Selected != "" || token == "" || token != cmd["token"] || id != person.deleting || !time.Now().Before(person.expires) || len(cmd) != 4 {
			return protocol.Failure("DELETE_CONFIRMATION_REQUIRED"), nil
		}
		result, err := db.Exec(ctx, "DELETE FROM"+persistence.CampaignTable+"WHERE account_id=$1 AND id=$2", person.Owner, id)
		return object{"kind": "deleted", "deleted": result.RowsAffected() == 1}, err
	}
	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(context.Background())
	identity, _ := cmd["identity"].(object)
	switch kind {
	case "create":
		if !validSave(identity) {
			return protocol.Failure("SAVE_REJECTED"), nil
		}
		id = protocol.Str(identity, "id")
		if _, err = tx.Exec(ctx, "SELECT pg_advisory_xact_lock($1::bigint)", person.Owner); err != nil {
			return nil, err
		}
		_, err = tx.Exec(ctx, `INSERT INTO mondria_explorers_campaigns(id,account_id,hero_species,partner_species,hero_name,partner_name) SELECT $1,$2,$3,$4,$5,$6 WHERE (SELECT count(*) FROM mondria_explorers_campaigns WHERE account_id=$2)<20 ON CONFLICT(id) DO NOTHING`, id, person.Owner, int(identity["hero"].(float64)), int(identity["partner"].(float64)), identity["heroName"], identity["partnerName"])
		if err != nil {
			return nil, err
		}
	case "select":
		person.Selected = ""
	case "prepare-delete":
		if person.Selected != "" {
			return protocol.Failure("INVALID_COMMAND"), nil
		}
	default:
		id = person.Selected
	}
	if !protocol.ValidID(id) {
		return protocol.Failure("NOT_FOUND"), nil
	}
	var save object
	err = tx.QueryRow(ctx, "SELECT "+fields+" FROM"+persistence.CampaignTable+"WHERE account_id=$1 AND id=$2 FOR UPDATE", person.Owner, id).Scan(&save)
	if errors.Is(err, pgx.ErrNoRows) {
		return protocol.Failure("NOT_FOUND"), nil
	}
	if err != nil {
		return nil, err
	}
	switch kind {
	case "select", "create":
		event := "selected"
		if kind == "create" {
			event = "created"
			for key, value := range identity {
				if save[key] != value {
					return protocol.Failure("SAVE_REJECTED"), nil
				}
			}
		}
		// Areas belong to the original starter identities, independent of their
		// expedition profile. Existing campaigns initialize lazily on selection.
		if path:=os.Getenv("MONDRIA_PMD_SPECIES_JSON");path!=""{
			catalog,err:=progression.Shared(path)
			if err!=nil{return nil,err}
			state,_,_,err:=persistence.EnsureTeamAreas(ctx,tx,person.Owner,id,catalog);if err!=nil{return nil,err}
			save["reserves"]=state.Reserves
			if state.Introduction==3 {
				plan,err:=state.Departure(catalog,int(save["hero"].(float64)),int(save["partner"].(float64)),2);if err!=nil{return nil,err}
				save["departure"]=plan
			}
		}
		if err = tx.Commit(ctx); err != nil {
			return nil, err
		}
		person.Selected = id
		return object{"kind": event, "save": save}, nil
	case "prepare-delete":
		person.deleting = id
		person.challenge = uuid.NewString()
		person.expires = time.Now().Add(2 * time.Minute)
		return object{"kind": "delete-prepared", "token": person.challenge, "save": save}, nil
	}
	var main, first, revisit object
	err = tx.QueryRow(ctx, `SELECT run_json,first_rescue_json,revisit_json FROM mondria_explorers_campaign_expeditions WHERE campaign_id=$1`, id).Scan(&main, &first, &revisit)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}
	if kind == "team-release" {
		if main["status"]!="cleared"||main["dungeonId"]!="mt-steel"||save["steelStep"]!=float64(7)||revisit["status"]=="active"{return protocol.Failure("TEAM_PLAN_LOCKED"),nil}
		reserve,ok:=cmd["reserveId"].(string)
		confirmed,valid:=cmd["confirmed"].(bool)
		if !ok||reserve==""||len(reserve)>128||!valid||!confirmed{return protocol.Failure("INVALID_COMMAND"),nil}
		for k:=range cmd{if k!="kind"&&k!="requestId"&&k!="reserveId"&&k!="confirmed"{return protocol.Failure("INVALID_COMMAND"),nil}}
		path:=os.Getenv("MONDRIA_PMD_SPECIES_JSON");if path==""{return protocol.Failure("STORY_CATALOG_MISSING"),nil}
		catalog,err:=progression.Shared(path);if err!=nil{return nil,err}
		state,h,p,err:=persistence.EnsureTeamAreas(ctx,tx,person.Owner,id,catalog);if err!=nil{return nil,err}
		next,changed,err:=state.ReleaseResident(catalog,h,p,reserve);if err!=nil{return protocol.Failure("TEAM_PLAN_REJECTED"),nil}
		plan,err:=next.Departure(catalog,h,p,2);if err!=nil{return nil,err}
		if changed{
			if _,err=tx.Exec(ctx,"UPDATE mondria_explorers_team_areas SET state_json=$2,updated_at=now() WHERE campaign_id=$1",id,next);err!=nil{return nil,err}
		}
		return object{"kind":"team-release","released":changed,"reserves":next.Reserves,"departure":plan},tx.Commit(ctx)
	}
	if kind == "team-plan" {
		if main["status"]!="cleared"||main["dungeonId"]!="mt-steel"||save["steelStep"]!=float64(7)||revisit["status"]=="active"{return protocol.Failure("TEAM_PLAN_LOCKED"),nil}
		reserve,ok:=cmd["reserveId"].(string)
		if !ok||len(reserve)>128{return protocol.Failure("INVALID_COMMAND"),nil}
		for k:=range cmd{if k!="kind"&&k!="requestId"&&k!="reserveId"{return protocol.Failure("INVALID_COMMAND"),nil}}
		path:=os.Getenv("MONDRIA_PMD_SPECIES_JSON");if path==""{return protocol.Failure("STORY_CATALOG_MISSING"),nil}
		catalog,err:=progression.Shared(path);if err!=nil{return nil,err}
		state,h,p,err:=persistence.EnsureTeamAreas(ctx,tx,person.Owner,id,catalog);if err!=nil{return nil,err}
		next,plan,err:=state.PlanDeparture(catalog,h,p,2,reserve)
		if err!=nil{return protocol.Failure("TEAM_PLAN_REJECTED"),nil}
		if next.DepartureReserveID!=state.DepartureReserveID{
			if _,err=tx.Exec(ctx,"UPDATE mondria_explorers_team_areas SET state_json=$2,updated_at=now() WHERE campaign_id=$1",id,next);err!=nil{return nil,err}
		}
		return object{"kind":"team-plan","departure":plan},tx.Commit(ctx)
	}
	if kind=="sinister-prelude"{return sinisterPrelude(ctx,tx,save,main,revisit,cmd)}
    if kind=="revisit-expedition"&&save["steelStep"]==float64(7)&&save["sinisterStep"]!=float64(1)&&save["sinisterStep"]!=float64(6){return protocol.Failure("STORY_LOCKED"),nil}
    if kind == "mt-steel-story" {
		if revisit["status"] == "active" { return protocol.Failure("STORY_LOCKED"), nil }
		return steelStory(ctx, tx, person.Owner, save, main, cmd)
	}
	if kind == "rescue-story" || kind == "thunderwave-story" || kind == "name-team" {
		return story(ctx, tx, save, main, cmd)
	}
	// Upgrade pre-delivery reunion receipts before the first subsequent dungeon.
	if kind == "next-expedition" && save["story"] == float64(11) && main["status"] == "cleared" && main["dungeonId"] == "tiny-woods" {
		existing, _ := save["reunionReward"].(object)
		if next, receipt, changed := GrantReunionReward(main, existing); changed {
			main = next
			if _, err = tx.Exec(ctx, "UPDATE"+persistence.CampaignTable+"SET reunion_reward=$2 WHERE id=$1", id, receipt); err != nil { return nil, err }
		}
	}
	if kind == "claim-reunion-storage" {
		if main["dungeonId"] == "mt-steel" && save["steelStep"] != float64(7) { return protocol.Failure("STORAGE_LOCKED"), nil }
		if main["status"] != "cleared" || revisit["status"] == "active" || protocol.Str(save,"teamName") == "" || save["story"] != float64(11) || main["dungeonId"] == "thunderwave-cave" && save["cave"] != float64(5) {
			return protocol.Failure("STORAGE_LOCKED"), nil
		}
		receipt,_ := save["reunionReward"].(object)
		next,result,claimed := ClaimReservedReunionItems(main,receipt)
		caveReceipt,_ := save["thunderwaveReward"].(object)
		caveResult := caveReceipt
		changed := claimed > 0
		if main["dungeonId"] == "thunderwave-cave" && save["cave"] == float64(5) {
			if granted, updated, delivered := GrantThunderwaveReward(next,caveReceipt); delivered {
				next,caveResult,changed = granted,updated,true
			} else {
				var n int
				next,caveResult,n = ClaimReservedThunderwaveItems(next,caveReceipt)
				claimed += n
				changed = changed || n > 0
			}
		}
		if changed {
			if _,err = tx.Exec(ctx,"UPDATE mondria_explorers_campaign_expeditions SET run_json=$2,updated_at=now() WHERE campaign_id=$1",id,next);err!=nil{return nil,err}
			if _,err = tx.Exec(ctx,"UPDATE"+persistence.CampaignTable+"SET reunion_reward=$2,thunderwave_reward=$3 WHERE id=$1",id,result,caveResult);err!=nil{return nil,err}
		}
		return object{"kind":"reunion-storage","claimed":claimed,"reunionReward":result,"thunderwaveReward":caveResult,"teamMoney":save["teamMoney"]},tx.Commit(ctx)
	}
	// Load only the owner-locked roster; the client cannot supply combat stats.
	if kind=="revisit-expedition" && save["steelStep"]==float64(7) && revisit["status"]!="active" {
		if path:=os.Getenv("MONDRIA_PMD_SPECIES_JSON");path!="" {
			catalog,err:=progression.Shared(path);if err!=nil{return nil,err}
			state,h,p,err:=persistence.EnsureTeamAreas(ctx,tx,person.Owner,id,catalog);if err!=nil{return nil,err}
			// Presentation readiness is only a restrictive allowlist; it never grants
			// species, areas, stats or a successful recruitment roll.
			assets:=[]int{}
			if raw,ok:=cmd["recruitAssets"].([]any);ok&&len(raw)<=16{
				for _,v:=range raw{if n,ok:=v.(float64);ok&&n>=1&&n<=386&&n==float64(int(n)){assets=append(assets,int(n))}}
			}
			nativeDungeon:=map[string]int{"tiny-woods":0,"thunderwave-cave":1,"mt-steel":2}[protocol.Str(cmd,"stage")]
			admission,err:=state.OrdinaryAdmission(catalog,h,p,recruitment.OrdinaryAssets(nativeDungeon,assets));if err!=nil{return nil,err}
			if len(admission.Species)>0&&main["redMovePilot"]!=nil{save["ordinaryAdmission"]=admission}
			if state.DepartureReserveID!=""{
				plan,err:=state.Departure(catalog,h,p,map[string]int{"tiny-woods":0,"thunderwave-cave":1,"mt-steel":2}[protocol.Str(cmd,"stage")]);if err!=nil||!plan.CombatReady||main["redMovePilot"]==nil{return protocol.Failure("TEAM_PLAN_REJECTED"),nil}
				for _,row:=range state.Reserves{if row.Member.ID==state.DepartureReserveID{save["departureMember"]=row.Member}}
			}
		}
	}
	if person.engine == nil {
		person.engine = expedition.New()
	}
	wasRevisit:=revisit["status"]=="active"
	event, main, first, revisit, err := person.engine.Expedition(save, cmd, main, first, revisit)
	if err != nil || main == nil {
		return event, err
	}
	if detail,ok:=event["event"].(object);ok&&detail["reserveResult"]!=nil{
		if err=settleDepartureReserve(ctx,tx,person.Owner,id,detail);err!=nil{return nil,err}
	}
	if detail,ok:=event["event"].(object);ok&&wasRevisit&&revisit==nil&&detail["accepted"]==true&&save["steelStep"]==float64(7){
      if view,ok:=detail["view"].(object);ok&&view["status"]=="cleared"{
        next,count:=SettleSinisterOuting(int(save["sinisterStep"].(float64)),int(save["sinisterClears"].(float64)))
        if next!=int(save["sinisterStep"].(float64)){
          if _,err=tx.Exec(ctx,"UPDATE"+persistence.CampaignTable+"SET sinister_step=$2,sinister_clears=$3 WHERE id=$1",id,next,count);err!=nil{return nil,err}
          save["sinisterStep"]=float64(next);save["sinisterClears"]=float64(count)
        }
      }
    }
    if detail,ok:=event["event"].(object);ok&&save["steelStep"]==float64(7){detail["sinisterStep"]=save["sinisterStep"];detail["sinisterClears"]=save["sinisterClears"]}
    _, err = tx.Exec(ctx, `INSERT INTO mondria_explorers_campaign_expeditions(campaign_id,run_json,first_rescue_json,revisit_json) VALUES($1,$2,$3,$4) ON CONFLICT(campaign_id) DO UPDATE SET run_json=excluded.run_json,first_rescue_json=excluded.first_rescue_json,revisit_json=excluded.revisit_json,updated_at=now()`, id, main, first, revisit)
	if err != nil {
		return nil, err
	}
	return event, tx.Commit(ctx)
}
