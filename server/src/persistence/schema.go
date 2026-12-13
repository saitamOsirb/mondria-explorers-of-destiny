package persistence

import _ "embed"

//go:embed schema.sql
var Schema string

const CampaignTable = ` mondria_explorers_campaigns `
