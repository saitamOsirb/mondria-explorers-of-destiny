package main

import (
	"context"
	_ "embed"
	"errors"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

//go:embed schema.sql
var schema string

const fields = `jsonb_build_object('id',id,'hero',hero_species,'partner',partner_species,'heroName',hero_name,'partnerName',partner_name,'checkpoint',checkpoint,'createdAt',created_at,'teamName',team_name,'thunderwaveReward',thunderwave_reward,'story',post_rescue_step,'cave',thunderwave_step)`
const table = ` mondria_explorers_campaigns `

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
	return len(save) == 5 && types[hero] != "" && types[hero] != types[partner] && validID(str(save, "id")) && validName(str(save, "heroName")) && validName(str(save, "partnerName"))
}
func (person *player) handle(ctx context.Context, cmd object) (object, error) {
	kind := str(cmd, "kind")
	id := str(cmd, "id")
	db := person.server.db
	token := person.challenge
	person.challenge = ""
	if kind == "town" && person.selected != "" {
		return person.server.square.accept(ctx, person, str(cmd, "command"))
	}
	person.server.square.leave(person)
	switch kind {
	case "list":
		person.selected = ""
		var saves []object
		err := db.QueryRow(ctx, `SELECT coalesce(jsonb_agg(item),'[]') FROM (SELECT `+fields+` AS item FROM`+table+`WHERE account_id=$1 ORDER BY created_at,id LIMIT 20) AS records`, person.owner).Scan(&saves)
		return object{"kind": "list", "saves": saves}, err
	case "confirm-delete":
		if person.selected != "" || token == "" || token != cmd["token"] || id != person.deleting || !time.Now().Before(person.expires) || len(cmd) != 4 {
			return failure("DELETE_CONFIRMATION_REQUIRED"), nil
		}
		result, err := db.Exec(ctx, "DELETE FROM"+table+"WHERE account_id=$1 AND id=$2", person.owner, id)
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
			return failure("SAVE_REJECTED"), nil
		}
		id = str(identity, "id")
		if _, err = tx.Exec(ctx, "SELECT pg_advisory_xact_lock($1::bigint)", person.owner); err != nil {
			return nil, err
		}
		_, err = tx.Exec(ctx, `INSERT INTO mondria_explorers_campaigns(id,account_id,hero_species,partner_species,hero_name,partner_name) SELECT $1,$2,$3,$4,$5,$6 WHERE (SELECT count(*) FROM mondria_explorers_campaigns WHERE account_id=$2)<20 ON CONFLICT(id) DO NOTHING`, id, person.owner, int(identity["hero"].(float64)), int(identity["partner"].(float64)), identity["heroName"], identity["partnerName"])
		if err != nil {
			return nil, err
		}
	case "select":
		person.selected = ""
	case "prepare-delete":
		if person.selected != "" {
			return failure("INVALID_COMMAND"), nil
		}
	default:
		id = person.selected
	}
	if !validID(id) {
		return failure("NOT_FOUND"), nil
	}
	var save object
	err = tx.QueryRow(ctx, "SELECT "+fields+" FROM"+table+"WHERE account_id=$1 AND id=$2 FOR UPDATE", person.owner, id).Scan(&save)
	if errors.Is(err, pgx.ErrNoRows) {
		return failure("NOT_FOUND"), nil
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
					return failure("SAVE_REJECTED"), nil
				}
			}
		}
		if err = tx.Commit(ctx); err != nil {
			return nil, err
		}
		person.selected = id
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
	if kind == "rescue-story" || kind == "thunderwave-story" || kind == "name-team" {
		return story(ctx, tx, save, main, cmd)
	}
	if person.engine == nil {
		person.engine = newEngine()
	}
	event, main, first, revisit, err := person.engine.expedition(save, cmd, main, first, revisit)
	if err != nil || main == nil {
		return event, err
	}
	_, err = tx.Exec(ctx, `INSERT INTO mondria_explorers_campaign_expeditions(campaign_id,run_json,first_rescue_json,revisit_json) VALUES($1,$2,$3,$4) ON CONFLICT(campaign_id) DO UPDATE SET run_json=excluded.run_json,first_rescue_json=excluded.first_rescue_json,revisit_json=excluded.revisit_json,updated_at=now()`, id, main, first, revisit)
	if err != nil {
		return nil, err
	}
	return event, tx.Commit(ctx)
}
func story(ctx context.Context, tx pgx.Tx, save, run, cmd object) (object, error) {
	hero, _ := run["hero"].(object)
	kind := str(cmd, "kind")
	cave := kind == "thunderwave-story"
	if run["status"] != "cleared" || hero["individualId"] != save["id"] || cave && (run["dungeonId"] != "thunderwave-cave" || save["story"] != float64(11)) || !cave && run["dungeonId"] != "tiny-woods" {
		return failure("STORY_LOCKED"), nil
	}
	step := int(save["story"].(float64))
	limit := 11
	column := "post_rescue_step"
	if cave {
		step = int(save["cave"].(float64))
		limit = 5
		column = "thunderwave_step"
	}
	response := object{"kind": kind}
	var err error
	if kind == "name-team" {
		name := str(cmd, "teamName")
		if step < 4 || !validName(name) || save["teamName"] != nil && save["teamName"] != name {
			return failure("TEAM_NAME_REJECTED"), nil
		}
		if step == 4 {
			step++
		}
		response["kind"] = "team-named"
		response["teamName"] = name
		_, err = tx.Exec(ctx, "UPDATE"+table+"SET team_name=$2,post_rescue_step=$3 WHERE id=$1", save["id"], name, step)
	} else {
		if expected, ok := cmd["expectedStep"]; ok && expected == float64(step) && step < limit {
			step++
		}
		reward := save["thunderwaveReward"]
		if cave {
			if reward == nil && step >= 2 {
				reward = object{"poke": 500, "items": []object{{"kind": "reviver-seed", "quantity": 1}, {"kind": "rawst-berry", "quantity": 1}}}
			}
			response["reward"] = reward
		}
		_, err = tx.Exec(ctx, "UPDATE"+table+"SET "+column+"=$2,thunderwave_reward=$3 WHERE id=$1", save["id"], step, reward)
	}
	if err != nil {
		return nil, err
	}
	response["step"] = step
	return response, tx.Commit(ctx)
}
