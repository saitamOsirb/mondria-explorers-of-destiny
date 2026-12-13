package campaign

// Original B24P reunion service 44 requests. IDs verified against
// pret/pmd-red include/constants/item.h. The receipt is persisted separately
// from the expedition bag until native item semantics are implemented.
func reunionReward() object {
	return object{"items": []object{
		{"nativeId": 55, "kind": "oran-berry", "quantity": 1},
		{"nativeId": 66, "kind": "pecha-berry", "quantity": 1},
		{"nativeId": 63, "kind": "rawst-berry", "quantity": 1},
	}}
}
