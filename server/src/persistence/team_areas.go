package persistence

import (
	"context"
	"errors"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/friendarea"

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

// AreaShop is the server's projection. No price, balance or unlock flag is
// accepted from the client. Postgame is not yet available in this campaign.
type AreaShop struct {
	State recruitment.TeamState `json:"-"`
	Areas friendarea.Preview `json:"areas"`
	Money int `json:"money"`
	Available []friendarea.Area `json:"available"`
	Outcome string `json:"outcome"`
}

func areaShopState(c *progression.Catalog,state recruitment.TeamState,h,p,money int,outcome string)(AreaShop,error){
	view,err:=state.Preview(c,h,p);if err!=nil{return AreaShop{},err}
	out:=AreaShop{State:state,Areas:view,Money:money,Available:[]friendarea.Area{},Outcome:outcome}
	shop:=friendarea.ShopContext{IntroductionComplete:state.Introduction==3}
	for _,a:=range friendarea.All(){if !state.Owned.Has(a.ID)&&shop.CanBuy(a){out.Available=append(out.Available,a)}}
	return out,nil
}

// TeamAreaShop handles both read (areaID==0) and purchase under the campaign
// transaction lock. Only a completed original introduction can authorize a
// sale; the Mt. Steel follow-up now issues that receipt transactionally.
func TeamAreaShop(ctx context.Context,tx pgx.Tx,owner int64,id string,c *progression.Catalog,areaID int)(AreaShop,error){
	state,h,p,err:=EnsureTeamAreas(ctx,tx,owner,id,c)
	if err!=nil{return AreaShop{},err}
	var money int
	var atBase bool
	err=tx.QueryRow(ctx,`SELECT c.team_money, COALESCE(e.run_json->>'status'='cleared' AND
		COALESCE(e.revisit_json->>'status','')<>'active',false)
		FROM mondria_explorers_campaigns c LEFT JOIN mondria_explorers_campaign_expeditions e ON e.campaign_id=c.id
		WHERE c.id=$1 AND c.account_id=$2`,id,owner).Scan(&money,&atBase)
	if err!=nil{return AreaShop{},err}
	if !atBase||state.Introduction!=3 {
		view,err:=areaShopState(c,state,h,p,money,"locked")
		if err==nil{view.Areas.ShopOpen=false;view.Available=[]friendarea.Area{}}
		return view,err
	}
	if areaID==0{return areaShopState(c,state,h,p,money,"ready")}
	owned,nextMoney,outcome,err:=friendarea.Buy(state.Owned,money,areaID,friendarea.ShopContext{IntroductionComplete:true})
	if err!=nil{return AreaShop{},err}
	if outcome=="purchased"{
		state.Owned=owned
		if err=state.Validate(c,h,p);err!=nil{return AreaShop{},err}
		if _,err=tx.Exec(ctx,"UPDATE mondria_explorers_team_areas SET state_json=$2,updated_at=now() WHERE campaign_id=$1",id,state);err!=nil{return AreaShop{},err}
		if _,err=tx.Exec(ctx,"UPDATE"+CampaignTable+"SET team_money=$2 WHERE id=$1 AND account_id=$3",id,nextMoney,owner);err!=nil{return AreaShop{},err}
	}
	return areaShopState(c,state,h,p,nextMoney,outcome)
}
