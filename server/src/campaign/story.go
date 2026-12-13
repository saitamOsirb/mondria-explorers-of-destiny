package campaign

import (
	"context"
	"github.com/jackc/pgx/v5"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/protocol"
)

func story(ctx context.Context, tx pgx.Tx, save, run, cmd object) (object, error) {
	hero, _ := run["hero"].(object)
	kind := protocol.Str(cmd, "kind")
	cave := kind == "thunderwave-story"
	if (kind != "rescue-story" && kind != "thunderwave-story" && kind != "name-team") || run["status"] != "cleared" || hero["individualId"] != save["id"] || cave && (run["dungeonId"] != "thunderwave-cave" || save["story"] != float64(11)) || !cave && run["dungeonId"] != "tiny-woods" {
		return protocol.Failure("STORY_LOCKED"), nil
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
		name := protocol.Str(cmd, "teamName")
		if step < 4 || !validName(name) || save["teamName"] != nil && save["teamName"] != name {
			return protocol.Failure("TEAM_NAME_REJECTED"), nil
		}
		if step == 4 {
			step++
		}
		response["kind"] = "team-named"
		response["teamName"] = name
		_, err = tx.Exec(ctx, "UPDATE"+persistence.CampaignTable+"SET team_name=$2,post_rescue_step=$3 WHERE id=$1", save["id"], name, step)
	} else {
		// Naming is a mandatory checkpoint. A generic advance must not bypass it.
		if expected, ok := cmd["expectedStep"]; ok && expected == float64(step) && step < limit && (cave || step != 4 || save["teamName"] != nil) {
			step++
		}
		reward := save["thunderwaveReward"]
		if !cave {
			receipt := save["reunionReward"]
			if step >= 3 {
				existing, _ := receipt.(object)
				next, granted, changed := GrantReunionReward(run, existing)
				if changed {
					if _, err = tx.Exec(ctx, "UPDATE mondria_explorers_campaign_expeditions SET run_json=$2,updated_at=now() WHERE campaign_id=$1", save["id"], next); err != nil {
						return nil, err
					}
					receipt = granted
				}
			}
			response["reunionReward"] = receipt
			_, err = tx.Exec(ctx, "UPDATE"+persistence.CampaignTable+"SET post_rescue_step=$2,reunion_reward=$3 WHERE id=$1", save["id"], step, receipt)
			if err != nil { return nil, err }
			response["step"] = step
			return response, tx.Commit(ctx)
		}
		if cave {
			if step >= 2 {
				existing, _ := reward.(object)
				next, granted, changed := GrantThunderwaveReward(run, existing)
				if changed {
					if _, err = tx.Exec(ctx, "UPDATE mondria_explorers_campaign_expeditions SET run_json=$2,updated_at=now() WHERE campaign_id=$1", save["id"], next); err != nil {
						return nil, err
					}
					reward = granted
				}
			}
			response["reward"] = reward
		}
		balance, _ := save["teamMoney"].(float64)
		settled, _ := save["thunderwaveCashSettled"].(bool)
		if step >= 2 && reward != nil {
			nextBalance, nextSettled := SettleThunderwaveCash(int(balance), settled)
			balance, settled = float64(nextBalance), nextSettled
		}
		response["teamMoney"] = balance
		_, err = tx.Exec(ctx, "UPDATE"+persistence.CampaignTable+"SET "+column+"=$2,thunderwave_reward=$3,team_money=$4,thunderwave_cash_settled=$5 WHERE id=$1", save["id"], step, reward, int(balance), settled)
	}
	if err != nil {
		return nil, err
	}
	response["step"] = step
	return response, tx.Commit(ctx)
}
