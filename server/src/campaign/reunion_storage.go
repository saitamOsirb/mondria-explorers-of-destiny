package campaign

import dungeonitems "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/items"

// Transfer only undelivered reunion items, not arbitrary client-provided
// inventory. The caller must persist both records in the same transaction.
func ClaimReservedReunionItems(run, receipt object) (object, object, int) {
	return claimStoryItems(run, receipt, map[float64]string{55:"oran-berry",66:"pecha-berry",63:"rawst-berry"})
}

func ClaimReservedThunderwaveItems(run, receipt object) (object, object, int) {
	return claimStoryItems(run, receipt, map[float64]string{58:"reviver-seed",63:"rawst-berry"})
}

func claimStoryItems(run, receipt object, allowed map[float64]string) (object, object, int) {
	if receipt == nil || receipt["delivered"] != true { return run, receipt, 0 }
	bag, ok := run["bag"].([]any)
	if !ok { return run, receipt, 0 }
	items, ok := receipt["items"].([]any)
	if !ok { return run, receipt, 0 }
	nextBag := make([]any, 0, len(bag)+3)
	count := 0
	for _, raw := range bag {
		item, ok := raw.(object)
		if !ok { return run, receipt, 0 }
		q, ok := item["quantity"].(float64)
		if !ok || q < 1 || q > dungeonitems.InventorySize || q != float64(int(q)) { return run, receipt, 0 }
		count += int(q)
		copy := object{}
		for k,v := range item { copy[k]=v }
		nextBag=append(nextBag,copy)
	}
	nextItems:=make([]any,0,len(items))
	claimed:=0
	for _,raw:=range items {
		item,ok:=raw.(object)
		if !ok { return run,receipt,0 }
		copy:=object{}
		for k,v:=range item {copy[k]=v}
		if count<dungeonitems.InventorySize && item["destination"]=="reserved" {
			id,_:=item["nativeId"].(float64)
			kind:=allowed[id]
			if kind==""||item["kind"]!=kind||item["quantity"]!=float64(1) {return run,receipt,0}
			found:=false
			for _,rawStack:=range nextBag {
				stack:=rawStack.(object)
				if stack["kind"]==kind {stack["quantity"]=stack["quantity"].(float64)+1;found=true;break}
			}
			if !found {nextBag=append(nextBag,object{"kind":kind,"quantity":float64(1)})}
			copy["destination"]="bag"
			count++
			claimed++
		}
		nextItems=append(nextItems,copy)
	}
	if claimed==0{return run,receipt,0}
	next:=object{}
	for k,v:=range run {next[k]=v}
	next["bag"]=nextBag
	if rev,ok:=run["revision"].(float64);ok {next["revision"]=rev+1}
	result:=object{}
	for k,v:=range receipt {result[k]=v}
	result["items"]=nextItems
	return next,result,claimed
}
