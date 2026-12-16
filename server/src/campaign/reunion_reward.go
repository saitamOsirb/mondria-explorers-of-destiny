package campaign

import dungeonitems "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/items"

// The original expedition toolbox supports twenty individual items. Overflow
// remains in the persistent receipt, explicitly not an accessible storage yet.
// A delivered receipt makes this operation idempotent even across reconnects.
func GrantReunionReward(run, existing object) (object, object, bool) {
	return grantStoryItems(run, existing, []object{
		{"nativeId": 55, "kind": "oran-berry", "quantity": 1},
		{"nativeId": 66, "kind": "pecha-berry", "quantity": 1},
		{"nativeId": 63, "kind": "rawst-berry", "quantity": 1},
	})
}

// GrantThunderwaveReward preserves the existing monetary receipt; item delivery
// is separate from a future spendable currency ledger.
func GrantThunderwaveReward(run, existing object) (object, object, bool) {
	next, receipt, changed := grantStoryItems(run, existing, []object{
		{"nativeId": 58, "kind": "reviver-seed", "quantity": 1},
		{"nativeId": 63, "kind": "rawst-berry", "quantity": 1},
	})
	if changed { receipt["poke"] = 500 }
	return next, receipt, changed
}

func grantStoryItems(run, existing object, items []object) (object, object, bool) {
	if existing != nil && existing["delivered"] == true {
		return run, existing, false
	}
	bag, ok := run["bag"].([]any)
	if !ok {
		return run, existing, false
	}
	nextBag := make([]any, 0, len(bag)+3)
	count := 0
	for _, entry := range bag {
		item, ok := entry.(object)
		if !ok { return run, existing, false }
		quantity, ok := item["quantity"].(float64)
		if !ok || quantity < 1 || quantity > dungeonitems.InventorySize || quantity != float64(int(quantity)) { return run, existing, false }
		count += int(quantity)
		copy := object{}
		for k, v := range item { copy[k] = v }
		nextBag = append(nextBag, copy)
	}
	for _, item := range items {
		if count >= dungeonitems.InventorySize {
			item["destination"] = "reserved"
			continue
		}
		item["destination"] = "bag"
		found := false
		for _, entry := range nextBag {
			stack := entry.(object)
			if stack["kind"] == item["kind"] {
				stack["quantity"] = stack["quantity"].(float64) + 1
				found = true
				break
			}
		}
		if !found { nextBag = append(nextBag, object{"kind": item["kind"], "quantity": float64(1)}) }
		count++
	}
	next := object{}
	for k, v := range run { next[k] = v }
	next["bag"] = nextBag
	if rev, ok := run["revision"].(float64); ok { next["revision"] = rev + 1 }
	return next, object{"delivered": true, "items": items}, true
}
