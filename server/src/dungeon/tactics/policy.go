// Package tactics recovers the original tactic IDs, unlock levels and
// decision gates. Spatial pathfinding remains in the expedition pilot.
// Reference: pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8
// include/constants/tactic.h, src/dungeon_data.c, src/dungeon_logic.c,
// src/dungeon_ai_movement.c and src/dungeon_ai_attack.c.
package tactics

import "fmt"

type ID int

const (
	Together ID = 0
	OtherWay ID = 1
	AfterFoes ID = 2
	AvoidFirstHit ID = 3
	AvoidTrouble ID = 6
	BePatient ID = 7
	KeepDistance ID = 8
	WaitThere ID = 9
	GetAway ID = 10
)

type Option struct {
	ID ID `json:"id"`
	Level int `json:"level"`
	TargetsLeader bool `json:"targetsLeader"`
}

var options = [...]Option{
	{Together, 1, true},
	{OtherWay, 25, false},
	{AfterFoes, 1, false},
	{AvoidFirstHit, 1, false},
	{AvoidTrouble, 35, true},
	{BePatient, 40, true},
	{KeepDistance, 20, true},
	{WaitThere, 15, false},
	{GetAway, 10, true},
}

func Available(level int) []Option {
	out := []Option{}
	for _, v := range options {
		if level >= v.Level && level <= 100 { out = append(out,v) }
	}
	return out
}

func Allowed(id ID,level int) bool {
	for _,v := range Available(level) { if v.ID == id { return true } }
	return false
}

// Policy contains the exact tactic-level attack/movement gates, not the
// cartridge's full target search or wander algorithm. Confusion, abilities,
// status conditions, collision and scripted guardians remain separate.
type Policy struct {
	Attack bool `json:"attack"`
	Movement string `json:"movement"`
}

func Evaluate(id ID,level,hp,maxHP int)(Policy,error){
	if !Allowed(id,level)||maxHP<1||maxHP>999||hp<0||hp>maxHP{
		return Policy{},fmt.Errorf("invalid-red-tactic-state")
	}
	if hp==0 { return Policy{false,"stay"},nil }
	half := hp <= maxHP/2
	switch id {
	case GetAway:
		return Policy{false,"flee"},nil
	case AvoidTrouble:
		if half { return Policy{false,"flee"},nil }
	case BePatient:
		if half { return Policy{true,"stay"},nil }
	case WaitThere:
		return Policy{true,"stay"},nil
	case KeepDistance:
		return Policy{false,"distance"},nil
	case AfterFoes:
		return Policy{true,"chase"},nil
	case AvoidFirstHit:
		return Policy{true,"avoid-first-hit"},nil
	case OtherWay:
		return Policy{true,"other-way"},nil
	}
	return Policy{true,"follow"},nil
}
