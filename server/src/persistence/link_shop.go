package persistence

import (
 "context"
 "encoding/json"
 "errors"
 "fmt"
 "os"
 "strings"
 "github.com/jackc/pgx/v5"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combatdata"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
)

type LinkMove struct {
 ID int `json:"id"`
 Name string `json:"name"`
}

type LinkShop struct {
 Role string `json:"role"`
 Money int `json:"money"`
 Outcome string `json:"outcome"`
 Revision int `json:"revision"`
 Mask int `json:"mask"`
 Moves []LinkMove `json:"moves"`
 AllowedMasks []int `json:"allowedMasks"`
 Price int `json:"price"`
}

// LeaderLinkShop shares the campaign row lock with expedition and other shops.
// A complete mask is submitted at once; no client-supplied price or move IDs.
func LeaderLinkShop(ctx context.Context,tx pgx.Tx,owner int64,id string,c *progression.Catalog,requested,revision int)(LinkShop,error){
 return TeamLinkShop(ctx,tx,owner,id,c,"hero",requested,revision)
}

func TeamLinkShop(ctx context.Context,tx pgx.Tx,owner int64,id string,c *progression.Catalog,role string,requested,revision int)(LinkShop,error){
 if role!="hero"&&role!="companion"{return LinkShop{},fmt.Errorf("invalid-link-role")}
 state,_,_,err:=EnsureTeamAreas(ctx,tx,owner,id,c)
 if err!=nil{return LinkShop{},err}
 view:=LinkShop{Role:role,Outcome:"locked",Moves:[]LinkMove{},AllowedMasks:[]int{},Price:combatdata.LinkPrice}
 var raw []byte
 var atBase bool
 err=tx.QueryRow(ctx,`SELECT c.team_money,e.run_json,COALESCE(e.run_json->>'status'='cleared' AND COALESCE(e.revisit_json->>'status','')<>'active',false)
 FROM mondria_explorers_campaigns c LEFT JOIN mondria_explorers_campaign_expeditions e ON e.campaign_id=c.id
 WHERE c.id=$1 AND c.account_id=$2`,id,owner).Scan(&view.Money,&raw,&atBase)
 if err!=nil{return view,err}
 // Conservative gate: use the existing verified post-Mt. Steel plaza.
 if !atBase||state.Introduction!=3||len(raw)==0{return view,nil}
 var saved struct{
  Revision int `json:"revision"`
  Hero struct{Moves []struct{Name string `json:"name"`} `json:"moves"`} `json:"hero"`
  Pilot *struct{
   IDs []int `json:"heroMoveIds"`
   Mask int `json:"heroLinkMask"`
   Companion *struct{Slots []combatdata.Slot `json:"slots"`;Mask int `json:"linkMask"`} `json:"companionLearning"`
  } `json:"redMovePilot"`
 }
 if err=json.Unmarshal(raw,&saved);err!=nil{return view,err}
 if saved.Pilot==nil{return view,nil}
 ids:=saved.Pilot.IDs
 mask:=saved.Pilot.Mask
 jsonPath:=[]string{"redMovePilot","heroLinkMask"}
 if role=="hero"{
  if len(ids)!=len(saved.Hero.Moves){return view,fmt.Errorf("invalid-link-shop-snapshot")}
  for i,move:=range saved.Hero.Moves{view.Moves=append(view.Moves,LinkMove{ids[i],move.Name})}
 }else{
  if saved.Pilot.Companion==nil{return view,nil}
  paths:=[]string{os.Getenv("MONDRIA_PMD_MOVES_JSON"),os.Getenv("MONDRIA_PMD_COMBAT_TYPES_JSON"),os.Getenv("MONDRIA_PMD_COMBAT_WEIGHTS_JSON")}
  if paths[0]==""||paths[1]==""||paths[2]==""{return view,nil}
  catalog,err:=combatdata.Shared(paths[0],paths[1],paths[2],c);if err!=nil{return view,err}
  ids=[]int{}
  mask=saved.Pilot.Companion.Mask
  jsonPath=[]string{"redMovePilot","companionLearning","linkMask"}
  for _,slot:=range saved.Pilot.Companion.Slots{
   raw,err:=catalog.Move(slot.MoveID);if err!=nil{return view,err}
   var move struct{Symbol string `json:"symbol"`}
   if err=json.Unmarshal([]byte(raw),&move);err!=nil{return view,err}
   ids=append(ids,slot.MoveID)
   view.Moves=append(view.Moves,LinkMove{slot.MoveID,strings.ReplaceAll(strings.TrimPrefix(move.Symbol,"MOVE_"),"_"," ")})
  }
 }
 if len(ids)==0||saved.Revision<0||saved.Revision>=1999999998{return view,fmt.Errorf("invalid-link-shop-snapshot")}
 if err=combatdata.ValidateLinks(ids,mask);err!=nil{return view,err}
 view.Revision=saved.Revision;view.Mask=mask
 for mask:=0;mask<16;mask+=2{if combatdata.ValidateLinks(ids,mask)==nil{view.AllowedMasks=append(view.AllowedMasks,mask)}}
 view.Outcome="ready"
 if requested==-1{return view,nil}
 if revision!=view.Revision{view.Outcome="stale";return view,nil}
 nextMoney,outcome,err:=combatdata.ChangeLinks(ids,view.Mask,requested,view.Money)
 if err!=nil{return view,err}
 view.Outcome=outcome
 if outcome!="updated"{return view,nil}
 tag,err:=tx.Exec(ctx,`UPDATE mondria_explorers_campaign_expeditions
 SET run_json=jsonb_set(jsonb_set(run_json,$4::text[],to_jsonb($2::integer),true),'{revision}',to_jsonb($3::integer)),updated_at=now()
 WHERE campaign_id=$1`,id,requested,view.Revision+1,jsonPath)
 if err!=nil{return view,err}
 if tag.RowsAffected()!=1{return view,errors.New("link-shop-snapshot-missing")}
 if _,err=tx.Exec(ctx,"UPDATE"+CampaignTable+"SET team_money=$2 WHERE id=$1 AND account_id=$3",id,nextMoney,owner);err!=nil{return view,err}
 view.Mask=requested;view.Revision++;view.Money=nextMoney
 return view,nil
}
