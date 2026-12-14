package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestStatusAdmission(t *testing.T) {
	for _, tc := range []struct {
		status, residual string
		hp int
		active, insomnia bool
		types []string
		want bool
	}{
		{"burn","",10,false,false,[]string{"TYPE_NORMAL","TYPE_FIRE"},false},
		{"freeze","",10,false,false,[]string{"TYPE_ICE"},false},
		{"poison","",10,false,false,[]string{"TYPE_STEEL"},false},
		{"bad-poison","",10,false,false,[]string{"TYPE_POISON"},false},
		{"poison","bad-poison",10,false,false,nil,false},
		{"bad-poison","poison",10,false,false,nil,true},
		{"sleep","",10,false,true,nil,false},
		{"sleep","",10,true,false,nil,false},
		{"confusion","burn",10,false,false,nil,true},
		{"flinch","",10,true,false,nil,false},
		{"leech-seed","",10,false,false,[]string{"TYPE_GRASS"},false},
		{"leech-seed","",10,true,false,nil,false},
		{"leech-seed","",10,false,false,nil,true},
		{"burn","",0,false,false,nil,false},
	} {
		if got:=mechanics.CanApplyStatus(tc.status,tc.residual,tc.hp,tc.active,tc.insomnia,tc.types); got!=tc.want { t.Fatalf("%+v: %v",tc,got) }
	}
}

func TestStatusDurationBounds(t *testing.T) {
	for _, tc:=range []struct{status string; base, upper int}{
		{"constriction",3,3},{"immobilize",3,3},{"confusion",6,6},{"freeze",3,2},{"sleep",3,4},{"leech-seed",11,2},
	} {
		for n:=-1;n<=tc.upper;n++ {
			d,ok:=mechanics.StatusDuration(tc.status,n)
			if ok!=(n>=0&&n<tc.upper) || (ok&&d!=tc.base+n) { t.Fatal(tc,n,d,ok) }
		}
	}
}
