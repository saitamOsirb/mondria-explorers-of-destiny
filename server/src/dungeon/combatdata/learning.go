package combatdata

import "fmt"

// LearningState is the persisted pilot queue. Unsupported effects are deferred,
// not substituted. Queue ordering is Mondria's deterministic adaptation.
type LearningState struct {
	Slots []Slot `json:"slots"`
	Pending []int `json:"pending"`
	Deferred []int `json:"deferred"`
}

func (c *Catalog) DecideLearning(id, level int, state LearningState, moveID, replaceSlot int) (LearningState, bool, error) {
	return c.DecideLearningWithIQ(id,level,1,state,moveID,replaceSlot)
}

func (c *Catalog) DecideLearningWithIQ(id,level,iq int,state LearningState,moveID,replaceSlot int)(LearningState,bool,error){
	if len(state.Slots)>4 || len(state.Pending)>412 || len(state.Deferred)>412 {
		return state,false,fmt.Errorf("invalid-red-learning-state")
	}
	seen:=map[int]bool{}
	check:=func(id int)bool{
		if id<1||id>412||c.symbols[id]==""||seen[id]{return false}
		seen[id]=true
		return true
	}
	for _,s:=range state.Slots {
		if !check(s.MoveID)||s.MaxPP!=c.pp[s.MoveID]||s.PP<0||s.PP>s.MaxPP{return state,false,fmt.Errorf("invalid-red-learning-slot")}
	}
	for _,ids:=range [][]int{state.Pending,state.Deferred}{for _,id:=range ids{if !check(id){return state,false,fmt.Errorf("invalid-red-learning-queue")}}}
	if len(state.Pending)==0||state.Pending[0]!=moveID||replaceSlot < -1||replaceSlot>=len(state.Slots){return state,false,nil}
	learned,err:=c.LearnedBetween(id,0,level,iq)
	if err!=nil{return state,false,err}
	eligible:=false
	for _,entry:=range learned{if entry.MoveID==moveID{eligible=true;break}}
	if !eligible{return state,false,nil}
	next:=LearningState{Slots:append([]Slot{},state.Slots...),Pending:append([]int{},state.Pending[1:]...),Deferred:append([]int{},state.Deferred...)}
	if replaceSlot>=0 {pp:=c.pp[moveID];next.Slots[replaceSlot]=Slot{MoveID:moveID,PP:pp,MaxPP:pp}}
	return next,true,nil
}

// SetAIEnabled models MOVE_FLAG_ENABLED_FOR_AI for independent unlinked slots.
// Disabled IDs are persisted in slot order, while newly learned moves default
// to enabled. Does not modify PP or the move order.
func SetAIEnabled(slots []Slot, disabled []int, id int, enabled bool) ([]int,bool,error) {
	if len(slots)>4||len(disabled)>4{return nil,false,fmt.Errorf("invalid-red-ai-slots")}
	owned:=map[int]bool{}
	for _,s:=range slots{
		if s.MoveID<1||s.MoveID>412||owned[s.MoveID]{return nil,false,fmt.Errorf("invalid-red-ai-slots")}
		owned[s.MoveID]=true
	}
	off:=map[int]bool{}
	for _,v:=range disabled{
		if !owned[v]||off[v]{return nil,false,fmt.Errorf("invalid-red-ai-disabled")}
		off[v]=true
	}
	if !owned[id]||off[id]==!enabled{return nil,false,nil}
	if enabled{delete(off,id)}else{off[id]=true}
	next:=[]int{}
	for _,s:=range slots{if off[s.MoveID]{next=append(next,s.MoveID)}}
	return next,true,nil
}
