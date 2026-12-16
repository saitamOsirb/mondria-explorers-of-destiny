package expedition

import (
	"encoding/json"
	"math"
	"regexp"
	"unicode/utf16"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/protocol"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/recruitment"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/items"
)

var expeditionRequestID = regexp.MustCompile(`^[A-Za-z0-9_-]{1,48}$`)

func DecodeCommand(raw string) object {
	if len(utf16.Encode([]rune(raw))) > 360 {
		return nil
	}
	var command object
	if json.Unmarshal([]byte(raw), &command) != nil ||
		command["version"] != float64(1) || command["kind"] != "expedition" ||
		!expeditionRequestID.MatchString(protocol.Str(command, "requestId")) {
		return nil
	}
	switch protocol.Str(command, "action") {
	case "state":
		if len(command) == 4 {
			return command
		}
	case "abandon":
		if len(command) == 5 && integerInRange(command["expectedRevision"], 0, 1999999998) {
			return command
		}
	case "turn":
		turn, ok := command["turn"].(object)
		if len(command) == 5 && ok && validExpeditionTurn(turn) {
			return command
		}
	}
	return nil
}

func validExpeditionTurn(turn object) bool {
	if !integerInRange(turn["expectedRevision"], 0, 1999999998) {
		return false
	}
	switch protocol.Str(turn, "type") {
	case "recruit-choice":
		accept,ok:=turn["accept"].(bool)
		name,valid:=turn["nickname"].(string)
		return len(turn)==4&&ok&&valid&&(accept||name=="")&&(name==""||recruitment.ValidNickname(name))
	case "pickup-item":
		return len(turn)==2
	case "drop-item","swap-item":
		return len(turn)==3&&items.ValidSupply(protocol.Str(turn,"kind"))
	case "wait", "stairs":
		return len(turn) == 2
	case "scene-next":
		return len(turn) == 3 && integerInRange(turn["expectedStep"], 0, 2)
	case "use-item":
		item := protocol.Str(turn, "kind")
		return len(turn) == 3 && (item == "ration" || item == "healing-herb" || item == "pp-tonic" || item == "oran-berry" || item == "pecha-berry" || item == "rawst-berry")
	case "walk", "attack":
		return len(turn) == 4 && validExpeditionDirection(turn)
	case "iq-skill":
		role:=protocol.Str(turn,"role")
		_,ok:=turn["enabled"].(bool)
		return len(turn)==5 && ok && validIQRole(role) && integerInRange(turn["skillId"],1,23)
	case "eat-gummi":
		role:=protocol.Str(turn,"role")
		return len(turn)==4 && validIQRole(role) && integerInRange(turn["itemId"],86,102)
	case "reserve-held-seed":
		role:=protocol.Str(turn,"role")
		kind,ok:=turn["kind"].(string)
		return len(turn)==4&&ok&&validIQRole(role)&&(kind==""||kind=="reviver-seed"||kind=="plain-seed")
	case "reserve-tactic":
		role:=protocol.Str(turn,"role")
		return len(turn)==4 && (role=="story-magnemite"||protocol.ValidID(role)) && integerInRange(turn["tacticId"],0,10) && turn["tacticId"]!=float64(4) && turn["tacticId"]!=float64(5)
	case "companion-tactic":
		return len(turn)==3 && integerInRange(turn["tacticId"],0,10) &&
			turn["tacticId"]!=float64(4) && turn["tacticId"]!=float64(5)
	case "reserve-move-enabled":
		role:=protocol.Str(turn,"role")
		_,ok:=turn["enabled"].(bool)
		return len(turn)==5 && ok && (role=="story-magnemite"||protocol.ValidID(role)) && integerInRange(turn["moveId"],1,412)
	case "companion-move-enabled":
		_, ok := turn["enabled"].(bool)
		return len(turn) == 4 && ok && integerInRange(turn["moveId"], 1, 412)
	case "learn-move":
		role := protocol.Str(turn, "role")
		return len(turn) == 5 && validIQRole(role) &&
			integerInRange(turn["moveId"], 1, 412) && integerInRange(turn["replaceSlot"], -1, 3)
	case "move":
		return len(turn) == 5 && integerInRange(turn["slot"], 0, 3) && validExpeditionDirection(turn)
	}
	return false
}

func validExpeditionDirection(turn object) bool {
	dx, dy := turn["dx"], turn["dy"]
	return integerInRange(dx, -1, 1) && integerInRange(dy, -1, 1) &&
		(dx != float64(0) || dy != float64(0))
}

func integerInRange(value any, lower, upper float64) bool {
	number, ok := value.(float64)
	return ok && number >= lower && number <= upper && math.Trunc(number) == number
}

// Identity must still resolve to a living actor in the authoritative run.
func validIQRole(role string) bool {return role=="hero"||role=="companion"||role=="story-magnemite"||protocol.ValidID(role)}
