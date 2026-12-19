package mechanics

// HasLightningRod identifies original Red Rescue Team ability holders.
func HasLightningRod(pmdID int) bool {
	switch pmdID {
	case 104, 105, 111, 112, 334, 335:
		return true
	}
	return false
}
