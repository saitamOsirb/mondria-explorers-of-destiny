// Data transcribed from pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8:
// include/constants/friend_area.h, src/dungeon_data.c (gFriendAreaSettings),
// src/strings.c (gFriendAreaNames). ID 0 is not a purchasable area.
package friendarea

type Area struct {
	ID int `json:"id"`
	Name string `json:"name"`
	Capacity int `json:"capacity"`
	Method string `json:"method"`
	Price int `json:"price"`
}

var areas = [...]Area{
	{0, "None", 0, "story-shop", 0},
	{1, "Bountiful Sea", 9, "postgame-shop", 5500},
	{2, "Treasure Sea", 10, "postgame-shop", 4500},
	{3, "Serene Sea", 4, "postgame-shop", 8000},
	{4, "Deep-Sea Floor", 12, "postgame-shop", 5500},
	{5, "Deep-Sea Current", 1, "legendary", 0},
	{6, "Seafloor Cave", 1, "legendary", 0},
	{7, "Shallow Beach", 5, "postgame-shop", 5000},
	{8, "Mt. Deepgreen", 12, "story-shop", 130},
	{9, "Mt. Cleft", 9, "postgame-shop", 5000},
	{10, "Mt. Moonview", 6, "wonder-mail", 0},
	{11, "Rainbow Peak", 1, "postgame-shop", 6500},
	{12, "Wild Plains", 13, "story-shop", 100},
	{13, "Beau Plains", 12, "story-shop", 600},
	{14, "Sky Blue Plains", 13, "wonder-mail", 0},
	{15, "Safari", 15, "story-shop", 700},
	{16, "Scorched Plains", 10, "postgame-shop", 5000},
	{17, "Sacred Field", 3, "postgame-shop", 6500},
	{18, "Mist-Rise Forest", 14, "story-shop", 150},
	{19, "Flyaway Forest", 12, "story-shop", 550},
	{20, "Overgrown Forest", 9, "story-shop", 600},
	{21, "Energetic Forest", 15, "postgame-shop", 5000},
	{22, "Mushroom Forest", 7, "story-shop", 500},
	{23, "Healing Forest", 1, "legendary", 0},
	{24, "Transform Forest", 6, "story-shop", 500},
	{25, "Secretive Forest", 9, "postgame-shop", 6500},
	{26, "Rub-a-Dub River", 7, "story-shop", 500},
	{27, "Tadpole Pond", 9, "story-shop", 500},
	{28, "Turtleshell Pond", 10, "postgame-shop", 5500},
	{29, "Mystic Lake", 4, "postgame-shop", 2500},
	{30, "Waterfall Lake", 4, "postgame-shop", 3500},
	{31, "Peanut Swamp", 7, "story-shop", 2500},
	{32, "Poison Swamp", 6, "postgame-shop", 8500},
	{33, "Echo Cave", 11, "postgame-shop", 7500},
	{34, "Cryptic Cave", 1, "postgame-shop", 6500},
	{35, "Dragon Cave", 3, "wonder-mail", 0},
	{36, "Boulder Cave", 4, "wonder-mail", 0},
	{37, "Jungle", 13, "story-shop", 800},
	{38, "Decrepit Lab", 7, "story-shop", 1000},
	{39, "Mt. Discipline", 11, "story-shop", 1200},
	{40, "Thunder Meadow", 11, "story-shop", 1000},
	{41, "Power Plant", 6, "story-shop", 600},
	{42, "Crater", 7, "postgame-shop", 7500},
	{43, "Furnace Desert", 7, "postgame-shop", 8500},
	{44, "Aged Chamber AN", 14, "postgame-shop", 5500},
	{45, "Aged Chamber O?", 14, "postgame-shop", 5500},
	{46, "Ancient Relic", 6, "postgame-shop", 8000},
	{47, "Darkness Ridge", 13, "legendary", 0},
	{48, "Frigid Cavern", 7, "postgame-shop", 9000},
	{49, "Ice Floe Beach", 5, "postgame-shop", 9500},
	{50, "Volcanic Pit", 1, "legendary", 0},
	{51, "Stratos Lookout", 1, "legendary", 0},
	{52, "Ravaged Field", 5, "story-shop", 1000},
	{53, "Magnetic Quarry", 3, "story-shop", 1000},
	{54, "Legendary Island", 3, "legendary", 7500},
	{55, "Southern Island", 2, "postgame-shop", 9500},
	{56, "Enclosed Island", 1, "legendary", 0},
	{57, "Final Island", 1, "postgame-shop", 8500},
}

func Lookup(id int) (Area,bool) {
	if id<=0||id>=len(areas){return Area{},false}
	return areas[id],true
}
func All() []Area {return append([]Area{},areas[1:]...)}
