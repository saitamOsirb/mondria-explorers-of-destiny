package campaign

const MaxTeamMoney = 99999
const ThunderwaveCashReward = 500

// SettleThunderwaveCash mirrors script_item.c: an award that would exceed the
// native cap is rejected in full, not clamped or partially paid. Settlement
// remains terminal, so replaying the cinematic cannot generate more money.
func SettleThunderwaveCash(balance int, settled bool) (int, bool) {
	if settled || balance < 0 || balance > MaxTeamMoney {
		return balance, settled
	}
	if balance <= MaxTeamMoney-ThunderwaveCashReward {
		balance += ThunderwaveCashReward
	}
	return balance, true
}
