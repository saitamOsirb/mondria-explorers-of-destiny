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
	learned,err:=c.LearnedBetween(id,0,level,1)
	if err!=nil{return state,false,err}
	eligible:=false
	for _,entry:=range learned{if entry.MoveID==moveID{eligible=true;break}}
	if !eligible{return state,false,nil}
	next:=LearningState{Slots:append([]Slot{},state.Slots...),Pending:append([]int{},state.Pending[1:]...),Deferred:append([]int{},state.Deferred...)}
	if replaceSlot>=0 {pp:=c.pp[moveID];next.Slots[replaceSlot]=Slot{MoveID:moveID,PP:pp,MaxPP:pp}}
	return next,true,nil
}
