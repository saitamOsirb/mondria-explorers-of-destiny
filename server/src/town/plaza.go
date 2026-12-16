package town

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"os"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/friendarea"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/protocol"
)

type object = protocol.Object

// Participant is the connection identity shared with the campaign session.
type Participant struct {
	DB *pgxpool.Pool
	Owner int64
	Selected string
	Notify func(protocol.Object)
}

type Plaza struct {
	sync.Mutex
	Terrain  []string
	Citizens []object
	visitors map[int64]*visitor
}
type visitor struct {
	person            *Participant
	name              string
	species, level, x, y int
	facing            string
	seen, moved, chat time.Time
	friendAreas *friendarea.Preview
}

//go:embed town-terrain.txt
var townTerrain string

type townPost struct {
	id           int
	name         string
	species      int
	x, y         int
	place, actor string
}

var townPosts = []townPost{
	{-1, "Kecleon", 352, 37, 35, "shops", "kecleon"},
	{-7, "Kecleon (MT)", 352, 50, 34, "wares", "kecleon-wares"},
	{-6, "Persian", 53, 80, 34, "bank", "persian"},
	{-4, "Wigglytuff", 40, 97, 34, "friend-areas", "wigglytuff"},
	{-3, "Kangaskhan", 115, 42, 65, "storage", "kangaskhan"},
	{-5, "Gulpin", 316, 79, 63, "moves", "gulpin"},
}

var townPortals = []struct {
	place string
	x, y  int
}{
	{"base", 3, 41},
	{"shops", 37, 36},
	{"mailbox", 10, 41},
	{"post", 115, 41},
	{"dojo", 65, 86},
	{"expeditions", 63, 64},
}

func (p *Plaza) NearestInteraction(x, y int) object {
	if y < 0 || y >= len(p.Terrain) || x < 0 || x >= len(p.Terrain[y]) {
		return nil
	}
	abs := func(n int) int { return max(n, -n) }
	distance := func(tx, ty int) int { return max(abs(tx-x), abs(ty-y)) }
	bestDistance, bestID := 3, 0
	var result object
	for _, post := range townPosts {
		switch p.Terrain[post.y][post.x] {
		case '.', '=', 'E':
			d := distance(post.x, post.y)
			if d < bestDistance || (d == bestDistance && d <= 2 && post.id < bestID) {
				bestDistance, bestID = d, post.id
				result = object{"kind": "npc", "id": post.actor, "place": post.place}
			}
		}
	}
	if result != nil {
		return result
	}
	bestPlace := ""
	for _, portal := range townPortals {
		d := distance(portal.x, portal.y)
		if d < bestDistance || (d == bestDistance && portal.place < bestPlace) {
			bestDistance, bestPlace = d, portal.place
		}
	}
	if bestPlace == "" {
		return nil
	}
	return object{"kind": "portal", "id": bestPlace, "place": bestPlace}
}

func (v *visitor) avatar() object {
	return object{"id": v.person.Owner, "name": v.name, "species": v.species, "level": v.level, "x": v.x, "y": v.y, "facing": v.facing}
}
func (p *Plaza) Init() {
	p.Terrain = strings.Fields(townTerrain)
	p.Citizens = make([]object, 0, len(townPosts))
	for _, post := range townPosts {
		switch p.Terrain[post.y][post.x] {
		case '.', '=', 'E':
			p.Citizens = append(p.Citizens, object{
				"id": post.id, "name": post.name, "species": post.species,
				"x": post.x, "y": post.y, "service": post.place,
				"homeX": post.x, "homeY": post.y, "facing": "s", "npc": true,
			})
		}
	}
	p.visitors = make(map[int64]*visitor)
}
func town(action string) object {
	return object{"kind": "town-presence", "version": 1, "action": action}
}
func (p *Plaza) broadcast(event object, near *visitor) {
	for _, v := range p.visitors {
		if near == nil || v.x >= near.x-8 && v.x <= near.x+8 && v.y >= near.y-8 && v.y <= near.y+8 {
			v.person.Notify(event)
		}
	}
}
func (p *Plaza) remove(id int64) {
	delete(p.visitors, id)
	event := town("leave")
	event["id"] = id
	p.broadcast(event, nil)
}
func (p *Plaza) Leave(person *Participant) {
	p.Lock()
	defer p.Unlock()
	if v := p.visitors[person.Owner]; v != nil && v.person == person {
		p.remove(person.Owner)
	}
}
func (p *Plaza) Accept(ctx context.Context, person *Participant, raw string) (object, error) {
	var cmd object
	if json.Unmarshal([]byte(raw), &cmd) != nil || cmd["kind"] != "town-presence" || cmd["version"] != float64(1) {
		return protocol.Failure("INVALID_COMMAND"), nil
	}
	action := protocol.Str(cmd, "action")
	ack := object{"kind": "town-ack"}
	if action=="leader-link-shop"||action=="leader-link-edit"{
        mask,revision:=-1,-1
        role:="hero"
        extra:=0
        if raw,ok:=cmd["role"];ok{
            extra=1
            value,valid:=raw.(string)
            if !valid||(value!="hero"&&value!="companion"){return protocol.Failure("INVALID_COMMAND"),nil}
            role=value
        }
        if action=="leader-link-edit"{
            m,mok:=cmd["mask"].(float64);r,rok:=cmd["expectedRevision"].(float64)
            if len(cmd)!=5+extra||!mok||!rok||m<0||m>14||m!=float64(int(m))||int(m)&1!=0||r<0||r>=1999999998||r!=float64(int(r)){return protocol.Failure("INVALID_COMMAND"),nil}
            mask,revision=int(m),int(r)
        }else if len(cmd)!=3+extra{return protocol.Failure("INVALID_COMMAND"),nil}
        return p.leaderLinkShop(ctx,person,role,mask,revision)
    }
    if action=="friend-area-shop"||action=="friend-area-buy"{
		areaID:=0
		if action=="friend-area-buy"{
			n,ok:=cmd["areaId"].(float64)
			if len(cmd)!=4||!ok||n<1||n>57||n!=float64(int(n)){return protocol.Failure("INVALID_COMMAND"),nil}
			areaID=int(n)
		}else if len(cmd)!=3{return protocol.Failure("INVALID_COMMAND"),nil}
		return p.friendAreaShop(ctx,person,areaID)
	}
	candidate := &visitor{person: person, x: 64, y: 40, facing: "s"}
	if action == "join" {
		var partner int
		err := person.DB.QueryRow(ctx, `SELECT c.hero_name,c.hero_species,c.partner_species,COALESCE((e.run_json->'hero'->>'dungeonLevel')::integer,5) FROM mondria_explorers_campaigns c LEFT JOIN mondria_explorers_campaign_expeditions e ON e.campaign_id=c.id WHERE c.id=$1 AND c.account_id=$2 AND c.post_rescue_step=11`, person.Selected, person.Owner).Scan(&candidate.name, &candidate.species, &partner, &candidate.level)
		if errors.Is(err, pgx.ErrNoRows) {
			person.Notify(town("unavailable"))
			return ack, nil
		}
		if err != nil {
			return nil, err
		}
		if path:=os.Getenv("MONDRIA_PMD_SPECIES_JSON");path!=""{
			catalog,err:=progression.Shared(path)
			if err!=nil{return nil,err}
			// Read the actual permanent state rather than regenerate ownership
			// on every visit. The selected campaign and owner are locked by SQL.
			tx,err:=person.DB.Begin(ctx)
			if err!=nil{return nil,err}
			defer tx.Rollback(context.Background())
			state,hero,savedPartner,err:=persistence.EnsureTeamAreas(ctx,tx,person.Owner,person.Selected,catalog)
			if err!=nil{return nil,err}
			if hero!=candidate.species||savedPartner!=partner{return protocol.Failure("NOT_FOUND"),nil}
			preview,err:=state.Preview(catalog,hero,savedPartner)
			if err!=nil{return nil,err}
			if err=tx.Commit(ctx);err!=nil{return nil,err}
			candidate.friendAreas=&preview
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
	v := p.visitors[person.Owner]
	if v != nil && v.person != person {
		v = nil
	}
	if action == "join" {
		if v == nil {
			if len(p.visitors) >= 48 && p.visitors[person.Owner] == nil {
				person.Notify(town("unavailable"))
				return ack, nil
			}
			v = candidate
			p.visitors[person.Owner] = v
		}
		v.level = candidate.level
		v.friendAreas = candidate.friendAreas
		v.seen = now
		avatars := append([]object{}, p.Citizens...)
		for _, other := range p.visitors {
			avatars = append(avatars, other.avatar())
		}
		event := town("welcome")
		event["avatars"] = avatars
		event["self"] = person.Owner
		event["terrain"] = p.Terrain
		person.Notify(event)
	} else if v == nil {
		person.Notify(town("reset"))
		return ack, nil
	} else {
		v.seen = now
		switch action {
		case "leave":
			p.remove(person.Owner)
			return ack, nil
		case "ping":
			person.Notify(town("pong"))
			return ack, nil
		case "chat":
			body := strings.TrimSpace(strings.Map(func(r rune) rune {
				if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) {
					return -1
				}
				return r
			}, protocol.Str(cmd, "message")))
			if body != "" && utf8.RuneCountInString(body) <= 160 && now.Sub(v.chat) >= time.Second {
				v.chat = now
				event := town("chat")
				event["name"] = v.name
				event["id"] = person.Owner
				event["message"] = body
				p.broadcast(event, v)
			}
			return ack, nil
		case "interact":
			if interaction := p.NearestInteraction(v.x, v.y); interaction != nil {
				event := town("interaction")
				event["interaction"] = interaction
				if interaction["id"]=="wigglytuff" && v.friendAreas!=nil {event["friendAreas"]=v.friendAreas}
				person.Notify(event)
			}
			return ack, nil
		case "enter-ground":
			if v.x >= 1 && v.x <= 5 && v.y >= 39 && v.y <= 43 {
				person.ground("base_camp")
			}
			return ack, nil
		case "move":
			direction := protocol.Str(cmd, "direction")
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
					person.Notify(town("expedition-entry"))
				case [2]int{3, 41}, [2]int{0, 40}:
					person.ground("base_camp")
				case [2]int{119, 40}, [2]int{66, 89}:
					person.ground("base_camp_2")
				}
			}
		default:
			return protocol.Failure("INVALID_COMMAND"), nil
		}
	}
	event := town("avatar")
	event["avatar"] = v.avatar()
	p.broadcast(event, nil)
	return ack, nil
}
func (person *Participant) ground(id string) {
	event := town("ground-entry")
	event["mapId"] = id
	person.Notify(event)
}
