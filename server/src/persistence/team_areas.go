package persistence

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/recruitment"
)

// EnsureTeamAreas must run within the caller's transaction. Lock the campaign
// row first, just like the expedition writer, so concurrent connections cannot
// initialize the same roster twice or read another account's roster.
// Does not write expedition snapshots or migrate legacy combat progression.
func EnsureTeamAreas(ctx context.Context,tx pgx.Tx,owner int64,id string,c *progression.Catalog)(recruitment.TeamState,int,int,error){
	var hero,partner int
	if err:=tx.QueryRow(ctx,"SELECT hero_species,partner_species FROM"+CampaignTable+"WHERE id=$1 AND account_id=$2 FOR UPDATE",id,owner).Scan(&hero,&partner);err!=nil{
		return recruitment.TeamState{},0,0,err
	}
	var state recruitment.TeamState
	err:=tx.QueryRow(ctx,"SELECT state_json FROM mondria_explorers_team_areas WHERE campaign_id=$1",id).Scan(&state)
	if errors.Is(err,pgx.ErrNoRows){
		state,err=recruitment.NewTeamState(c,hero,partner)
		if err==nil{
			_,err=tx.Exec(ctx,"INSERT INTO mondria_explorers_team_areas(campaign_id,state_json) VALUES($1,$2)",id,state)
		}
	}
	if err!=nil{return recruitment.TeamState{},0,0,err}
	if err=state.Validate(c,hero,partner);err!=nil{return recruitment.TeamState{},0,0,err}
	return state,hero,partner,nil
}
