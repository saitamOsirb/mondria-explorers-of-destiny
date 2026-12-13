// Package progression implements the recovered Red Rescue Team progression rules.
// Reference: pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8.
// The historical TypeScript implementation remains a parity oracle, not a runtime dependency.
package progression

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"regexp"
	"path/filepath"
	"sync"
)

const Reference = "69fd3c11cb8d90fc727984344ef5f3e90226f2c8"
const ExperienceCap = 9999999

type Stats struct {
	Attack int `json:"attack"`
	SpecialAttack int `json:"specialAttack"`
	Defense int `json:"defense"`
	SpecialDefense int `json:"specialDefense"`
}

type Growth struct {
	Level int `json:"level"`
	Experience int `json:"experience"`
	HP int `json:"hp"`
	Stats
}

type Species struct {
	PMDID int `json:"pmdId"`
	DexID int `json:"dexId"`
	BaseHP int `json:"baseHp"`
	ExpYield int `json:"expYield"`
	Stats
	BodySize int `json:"bodySize"`
	FriendArea int `json:"friendArea"`
	FriendAreaException bool `json:"friendAreaException"`
	RecruitRate int `json:"recruitRate"`
	Growth []Growth `json:"growth"`
}

type Progress struct {
	Level int `json:"level"`
	Experience int `json:"experience"`
	HP int `json:"hp"`
	MaxHP int `json:"maxHp"`
	Stats
}

type Bounds struct {
	Start int `json:"expLevelStart"`
	Next *int `json:"expNextLevel"`
}

type Catalog struct {
	digest string
	pmd map[int]*Species
	dex map[int]*Species
}

var gameCode = regexp.MustCompile("^B24[EPJ]$")
var sha256Hex = regexp.MustCompile("^[a-f0-9]{64}$")

func between(v, lo, hi int) bool { return v >= lo && v <= hi }
func validStats(s Stats, max int) bool {
	return between(s.Attack,0,max) && between(s.SpecialAttack,0,max) &&
		between(s.Defense,0,max) && between(s.SpecialDefense,0,max)
}

// JSON integers cannot be absent or null: encoding/json would otherwise
// silently substitute zero for fields where zero is a legitimate value.
func required(raw []byte, fields ...string) error {
	var obj map[string]json.RawMessage
	if err := json.Unmarshal(raw,&obj); err != nil { return err }
	for _, field := range fields {
		v, ok := obj[field]
		if !ok || bytes.Equal(bytes.TrimSpace(v),[]byte("null")) {
			return fmt.Errorf("missing-red-field-%s",field)
		}
	}
	return nil
}

func (g *Growth) UnmarshalJSON(raw []byte) error {
	if err := required(raw,"level","experience","hp","attack","specialAttack","defense","specialDefense"); err != nil { return err }
	type plain Growth
	return json.Unmarshal(raw,(*plain)(g))
}

func (s *Species) UnmarshalJSON(raw []byte) error {
	if err := required(raw,"pmdId","dexId","baseHp","expYield","attack","specialAttack","defense","specialDefense","bodySize","friendArea","friendAreaException","recruitRate","growth"); err != nil { return err }
	type plain Species
	return json.Unmarshal(raw,(*plain)(s))
}

func (p *Progress) UnmarshalJSON(raw []byte) error {
	if err := required(raw,"level","experience","hp","maxHp","attack","specialAttack","defense","specialDefense"); err != nil { return err }
	type plain Progress
	return json.Unmarshal(raw,(*plain)(p))
}

func Load(path string) (*Catalog,error) {
	raw,err := os.ReadFile(path)
	if err != nil { return nil,err }
	return Parse(raw)
}

// Shared returns one immutable catalog per absolute path for the process.
// A running server pins its catalog bytes; changing the file requires restart.
var shared struct {
	sync.Mutex
	byPath map[string]*Catalog
}

func Shared(path string) (*Catalog,error) {
	absolute,err:=filepath.Abs(path)
	if err!=nil {return nil,err}
	shared.Lock()
	defer shared.Unlock()
	if c:=shared.byPath[absolute];c!=nil {return c,nil}
	c,err:=Load(absolute)
	if err!=nil {return nil,err}
	if shared.byPath==nil {shared.byPath=make(map[string]*Catalog)}
	shared.byPath[absolute]=c
	return c,nil
}

func Parse(raw []byte) (*Catalog,error) {
	var data struct {
		SchemaVersion int `json:"schemaVersion"`
		Reference struct {
			Repository string `json:"repository"`
			Commit string `json:"commit"`
		} `json:"reference"`
		Cartridge struct {
			GameCode string `json:"gameCode"`
			SHA256 string `json:"sha256"`
		} `json:"cartridge"`
		Profiles []Species `json:"profiles"`
	}
	if err := json.Unmarshal(raw,&data); err != nil { return nil,fmt.Errorf("invalid-red-catalog: %w",err) }
	if data.SchemaVersion != 1 || data.Reference.Repository != "pret/pmd-red" || data.Reference.Commit != Reference ||
		!gameCode.MatchString(data.Cartridge.GameCode) || !sha256Hex.MatchString(data.Cartridge.SHA256) || len(data.Profiles)!=419 {
		return nil,fmt.Errorf("invalid-red-catalog-header")
	}
	sum:=sha256.Sum256(raw)
	c:=&Catalog{digest:hex.EncodeToString(sum[:]),pmd:make(map[int]*Species,419),dex:make(map[int]*Species,386)}
	for i:=range data.Profiles {
		p:=&data.Profiles[i]
		if !between(p.PMDID,1,419) || c.pmd[p.PMDID]!=nil || !between(p.DexID,1,386) ||
			!between(p.BaseHP,1,999) || !between(p.ExpYield,0,ExperienceCap) || !between(p.BodySize,1,6) ||
			!between(p.FriendArea,0,255) || !between(p.RecruitRate,-999,999) || !validStats(p.Stats,255) {
			return nil,fmt.Errorf("invalid-red-species-profile-%d",p.PMDID)
		}
		if err:=validateGrowth(p.Growth);err!=nil {return nil,fmt.Errorf("invalid-red-growth-%d: %w",p.PMDID,err)}
		if p.Growth[0].Experience!=0 {return nil,fmt.Errorf("invalid-red-initial-growth-%d",p.PMDID)}
		c.pmd[p.PMDID]=p
		if first:=c.dex[p.DexID];first==nil || first.PMDID>p.PMDID {c.dex[p.DexID]=p}
	}
	if len(c.dex)!=386 {return nil,fmt.Errorf("incomplete-red-dex")}
	for id,dex:=range map[int]int{1:1,25:25,290:265,286:261,264:239,336:311,337:312} {
		if c.pmd[id].DexID!=dex {return nil,fmt.Errorf("invalid-red-id-mapping-%d",id)}
	}
	return c,nil
}

func (c *Catalog) Digest() string {return c.digest}

// Return copies so neither the bridge nor its callers can mutate cached data.
func (c *Catalog) Species(id int, byDex bool) (Species,error) {
	p:=c.pmd[id]
	if byDex {p=c.dex[id]}
	if p==nil {return Species{},fmt.Errorf("unknown-red-species-%d",id)}
	copy:=*p
	copy.Growth=append([]Growth(nil),p.Growth...)
	return copy,nil
}

// Metadata is a compact projection for the transition bridge; all growth
// rows remain in the shared native catalog.
func (c *Catalog) Metadata(id int, byDex bool) (Species,error) {
	p:=c.pmd[id]
	if byDex {p=c.dex[id]}
	if p==nil {return Species{},fmt.Errorf("unknown-red-species-%d",id)}
	copy:=*p
	copy.Growth=nil
	return copy,nil
}

func (c *Catalog) profile(id int) (*Species,error) {
	p:=c.pmd[id]
	if p==nil {return nil,fmt.Errorf("unknown-red-pmd-%d",id)}
	return p,nil
}

func validateGrowth(g []Growth) error {
	if len(g)!=100 {return fmt.Errorf("invalid-red-growth-length")}
	prev:=0
	for i,row:=range g {
		if row.Level!=i+1 || !between(row.Experience,prev,ExperienceCap) ||
			!between(row.HP,0,65535) || !validStats(row.Stats,65535) {return fmt.Errorf("invalid-red-growth-row-%d",i+1)}
		prev=row.Experience
	}
	return nil
}

func EnemyExperience(base,level int,method string) (int,error) {
	if !between(base,0,ExperienceCap) || !between(level,1,100) {return 0,fmt.Errorf("invalid-red-exp-input")}
	exp:=base+base*(level-1)/10
	switch method {
	case "basic": exp/=2
	case "move":
	case "linked": exp=exp*3/2
	default:return 0,fmt.Errorf("invalid-red-exp-multiplier")
	}
	return max(1,exp),nil
}

func grow(p *Progress,row Growth) {
	p.MaxHP=min(999,p.MaxHP+row.HP)
	p.HP=min(p.MaxHP,p.HP+row.HP)
	p.Attack=min(255,p.Attack+row.Attack)
	p.SpecialAttack=min(255,p.SpecialAttack+row.SpecialAttack)
	p.Defense=min(255,p.Defense+row.Defense)
	p.SpecialDefense=min(255,p.SpecialDefense+row.SpecialDefense)
}

func (c *Catalog) At(id,level int) (Progress,error) {
	s,err:=c.profile(id)
	if err!=nil {return Progress{},err}
	if !between(level,1,100) {return Progress{},fmt.Errorf("invalid-red-level")}
	p:=Progress{Level:level,Experience:s.Growth[level-1].Experience,HP:s.BaseHP,MaxHP:s.BaseHP,Stats:s.Stats}
	for _,row:=range s.Growth[1:level] {grow(&p,row)}
	p.HP=p.MaxHP
	return p,nil
}

func (c *Catalog) Bounds(id,level int) (Bounds,error) {
	s,err:=c.profile(id)
	if err!=nil {return Bounds{},err}
	if !between(level,1,100) {return Bounds{},fmt.Errorf("invalid-red-level")}
	b:=Bounds{Start:s.Growth[level-1].Experience}
	if level<100 {n:=s.Growth[level].Experience;b.Next=&n}
	return b,nil
}

// Award preserves the existing HP and stat deltas rather than recomputing
// a character from base stats on every kill. Catalog rows were validated at load.
func (c *Catalog) Award(id int,p Progress,gained int) (Progress,error) {
	s,err:=c.profile(id)
	if err!=nil {return Progress{},err}
	if !between(p.Level,1,100) || !between(p.Experience,0,ExperienceCap) || gained<0 ||
		!between(p.MaxHP,1,999) || !between(p.HP,0,p.MaxHP) || !validStats(p.Stats,255) {
		return Progress{},fmt.Errorf("invalid-red-progress")
	}
	if p.Level==100 || gained==0 {return p,nil}
	p.Experience+=min(ExperienceCap-p.Experience,gained)
	for p.Level<100 {
		row:=s.Growth[p.Level]
		if row.Experience>p.Experience {break}
		p.Level++
		grow(&p,row)
	}
	return p,nil
}
