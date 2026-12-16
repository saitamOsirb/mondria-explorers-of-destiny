package combatdata

import "fmt"

// LinkMask encodes MOVE_FLAG_SUBSEQUENT_IN_LINK_CHAIN by occupied slot.
// The first slot never has the flag. Sources: pret/pmd-red@69fd3c11,
// moves.c (TryLinkMovesAfter, UnlinkMovesAfter, DoesMoveCharge).
const LinkPrice = 150

func chargeMove(id int) bool {
 switch id {
 case 151,100,60,75,348,153,205,156,8:
  return true
 }
 return false
}

func ValidateLinks(ids []int, mask int) error {
 if len(ids)>4||mask<0||mask&1!=0||mask>>len(ids)!=0{return fmt.Errorf("invalid-linked-moves")}
 seen:=map[int]bool{}
 for i,id:=range ids {
  if id<1||id>412||seen[id]{return fmt.Errorf("invalid-linked-slots")}
  seen[id]=true
  if i>0&&mask&(1<<i)!=0&&(chargeMove(id)||chargeMove(ids[i-1])){return fmt.Errorf("charging-move-cannot-link")}
 }
 return nil
}

// Chain returns the ordered slots at a chain head, not a trailing member.
func Chain(ids []int,mask,head int)([]int,error){
 if err:=ValidateLinks(ids,mask);err!=nil{return nil,err}
 if head<0||head>=len(ids)||mask&(1<<head)!=0{return nil,fmt.Errorf("invalid-linked-head")}
 slots:=[]int{head}
 for i:=head+1;i<len(ids)&&mask&(1<<i)!=0;i++{slots=append(slots,i)}
 return slots,nil
}

// Prune breaks the entire affected chain when a member runs out of PP.
// Independently linked groups are retained.
func PruneLinks(slots []Slot,mask int)(int,error){
 ids:=make([]int,len(slots));for i,s:=range slots{ids[i]=s.MoveID}
 if err:=ValidateLinks(ids,mask);err!=nil{return 0,err}
 next:=mask
 for head:=0;head<len(slots);{
  chain,_:=Chain(ids,mask,head)
  exhausted:=false
  for _,i:=range chain{if slots[i].PP<=0{exhausted=true}}
  if exhausted{for _,i:=range chain{next &^=1<<i}}
  head+=len(chain)
 }
 return next,nil
}

// ChangeLinks applies a complete menu edit in one atomic operation. The
// native shop charges once when links have been added during a visit;
// this projection charges once per confirmed edit, not per individual edge.
func ChangeLinks(ids []int,old,next,balance int)(int,string,error){
 if err:=ValidateLinks(ids,old);err!=nil{return balance,"",err}
 if err:=ValidateLinks(ids,next);err!=nil{return balance,"invalid",nil}
 if old==next{return balance,"unchanged",nil}
 if next&^old!=0{
  if balance<LinkPrice{return balance,"insufficient",nil}
  return balance-LinkPrice,"updated",nil
 }
 return balance,"updated",nil
}
