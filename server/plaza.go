package main

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/jackc/pgx/v5"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"
)

type plaza struct {
	sync.Mutex
	Terrain  []string
	Citizens []object
	runtime  *engine
	visitors map[int64]*visitor
}
type visitor struct {
	person            *player
	name              string
	species, x, y     int
	facing            string
	seen, moved, chat time.Time
}

func (v *visitor) avatar() object {
	return object{"id": v.person.owner, "name": v.name, "species": v.species, "x": v.x, "y": v.y, "facing": v.facing}
}
func (p *plaza) init() {
	p.runtime = newEngine()
	data, err := p.runtime.vm.RunString(`JSON.stringify({terrain:rules.TOWN_SQUARE_TERRAIN,citizens:rules.createTownAmbientNpcs(rules.TOWN_SQUARE_TERRAIN)})`)
	if err != nil {
		panic(err)
	}
	if err = json.Unmarshal([]byte(data.String()), p); err != nil {
		panic(err)
	}
	p.visitors = make(map[int64]*visitor)
}
func town(action string) object {
	return object{"kind": "town-presence", "version": 1, "action": action}
}
func (p *plaza) broadcast(event object, near *visitor) {
	for _, v := range p.visitors {
		if near == nil || v.x >= near.x-8 && v.x <= near.x+8 && v.y >= near.y-8 && v.y <= near.y+8 {
			v.person.notify(event)
		}
	}
}
func (p *plaza) remove(id int64) {
	delete(p.visitors, id)
	event := town("leave")
	event["id"] = id
	p.broadcast(event, nil)
}
func (p *plaza) leave(person *player) {
	p.Lock()
	defer p.Unlock()
	if v := p.visitors[person.owner]; v != nil && v.person == person {
		p.remove(person.owner)
	}
}
func (p *plaza) accept(ctx context.Context, person *player, raw string) (object, error) {
	var cmd object
	if json.Unmarshal([]byte(raw), &cmd) != nil || cmd["kind"] != "town-presence" || cmd["version"] != float64(1) {
		return failure("INVALID_COMMAND"), nil
	}
	action := str(cmd, "action")
	ack := object{"kind": "town-ack"}
	candidate := &visitor{person: person, x: 64, y: 40, facing: "s"}
	if action == "join" {
		err := person.server.db.QueryRow(ctx, "SELECT hero_name,hero_species FROM"+table+"WHERE id=$1 AND account_id=$2 AND post_rescue_step=11", person.selected, person.owner).Scan(&candidate.name, &candidate.species)
		if errors.Is(err, pgx.ErrNoRows) {
			person.notify(town("unavailable"))
			return ack, nil
		}
		if err != nil {
			return nil, err
		}
	}
	p.Lock()
	defer p.Unlock()
	now := time.Now()
	for id, v := range p.visitors {
		if now.Sub(v.seen) > 25*time.Second {
			p.remove(id)
		}
	}
	v := p.visitors[person.owner]
	if v != nil && v.person != person {
		v = nil
	}
	if action == "join" {
		if v == nil {
			if len(p.visitors) >= 48 && p.visitors[person.owner] == nil {
				person.notify(town("unavailable"))
				return ack, nil
			}
			v = candidate
			p.visitors[person.owner] = v
		}
		v.seen = now
		avatars := append([]object{}, p.Citizens...)
		for _, other := range p.visitors {
			avatars = append(avatars, other.avatar())
		}
		event := town("welcome")
		event["avatars"] = avatars
		event["self"] = person.owner
		event["terrain"] = p.Terrain
		person.notify(event)
	} else if v == nil {
		person.notify(town("reset"))
		return ack, nil
	} else {
		v.seen = now
		switch action {
		case "leave":
			p.remove(person.owner)
			return ack, nil
		case "ping":
			person.notify(town("pong"))
			return ack, nil
		case "chat":
			body := strings.TrimSpace(strings.Map(func(r rune) rune {
				if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) {
					return -1
				}
				return r
			}, str(cmd, "message")))
			if body != "" && utf8.RuneCountInString(body) <= 160 && now.Sub(v.chat) >= time.Second {
				v.chat = now
				event := town("chat")
				event["name"] = v.name
				event["id"] = person.owner
				event["message"] = body
				p.broadcast(event, v)
			}
			return ack, nil
		case "interact":
			interaction, err := p.runtime.call("nearestTownGroundInteraction", v.x, v.y, p.Citizens)
			if err != nil {
				return nil, err
			}
			if interaction != nil {
				event := town("interaction")
				event["interaction"] = interaction
				person.notify(event)
			}
			return ack, nil
		case "enter-ground":
			if v.x >= 1 && v.x <= 5 && v.y >= 39 && v.y <= 43 {
				person.ground("base_camp")
			}
			return ack, nil
		case "move":
			direction := str(cmd, "direction")
			delta, ok := map[string][2]int{"n": {0, -1}, "s": {0, 1}, "w": {-1, 0}, "e": {1, 0}}[direction]
			if !ok || now.Sub(v.moved) < 138*time.Millisecond {
				return ack, nil
			}
			v.moved = now
			v.facing = direction
			x, y := v.x+delta[0], v.y+delta[1]
			if y >= 0 && y < len(p.Terrain) && x >= 0 && x < len(p.Terrain[y]) && p.Terrain[y][x] == '.' {
				v.x, v.y = x, y
				switch [2]int{x, y} {
				case [2]int{64, 0}:
					person.notify(town("expedition-entry"))
				case [2]int{3, 41}, [2]int{0, 40}:
					person.ground("base_camp")
				case [2]int{119, 40}, [2]int{66, 89}:
					person.ground("base_camp_2")
				}
			}
		default:
			return failure("INVALID_COMMAND"), nil
		}
	}
	event := town("avatar")
	event["avatar"] = v.avatar()
	p.broadcast(event, nil)
	return ack, nil
}
func (person *player) ground(id string) {
	event := town("ground-entry")
	event["mapId"] = id
	person.notify(event)
}
