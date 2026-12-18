package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestPressure(t *testing.T) {
	for _, id := range []int{142,144,145,146,150,268,269,270,274,275,384,387,414,417,418,419} {
		if !mechanics.HasPressure(id) { t.Fatal(id) }
	}
	if mechanics.HasPressure(1) || mechanics.PressureRemainingPP(0,true)!=0 || mechanics.PressureRemainingPP(1,true)!=0 || mechanics.PressureRemainingPP(5,true)!=4 || mechanics.PressureRemainingPP(5,false)!=5 { t.Fatal("pressure PP") }
}
