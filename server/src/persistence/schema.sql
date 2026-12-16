CREATE TABLE IF NOT EXISTS explorers_accounts (
 id bigint GENERATED ALWAYS AS IDENTITY (START WITH 8000000000000000 MAXVALUE 9007199254740991) PRIMARY KEY,
 identity_key text NOT NULL UNIQUE,
 password_hash text
);
CREATE TABLE IF NOT EXISTS explorers_sessions (
 digest bytea PRIMARY KEY,
 account_id bigint NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS explorers_expiry ON explorers_sessions(expires_at);
CREATE TABLE IF NOT EXISTS mondria_explorers_campaigns (
 id UUID PRIMARY KEY, account_id BIGINT NOT NULL CHECK(account_id>0),
 hero_species INTEGER NOT NULL, partner_species INTEGER NOT NULL,
 hero_name VARCHAR(64) NOT NULL, partner_name VARCHAR(64) NOT NULL,
 checkpoint TEXT NOT NULL DEFAULT 'tiny-woods-entry' CHECK(checkpoint='tiny-woods-entry'),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 );
ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS team_name VARCHAR(64);
ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS thunderwave_step INTEGER NOT NULL DEFAULT 0 CHECK(thunderwave_step BETWEEN 0 AND 5);
ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS thunderwave_reward JSONB;
ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS post_rescue_step INTEGER NOT NULL DEFAULT 0 CHECK(post_rescue_step BETWEEN 0 AND 9);
DO $migration$
 BEGIN
  LOCK TABLE mondria_explorers_campaigns IN ACCESS EXCLUSIVE MODE;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='mondria_explorers_campaigns'::regclass AND conname='explorers_post_rescue_step_v2') THEN
   ALTER TABLE mondria_explorers_campaigns DROP CONSTRAINT IF EXISTS mondria_explorers_campaigns_post_rescue_step_check;
   UPDATE mondria_explorers_campaigns SET post_rescue_step=post_rescue_step+2 WHERE post_rescue_step>6;
   ALTER TABLE mondria_explorers_campaigns ADD CONSTRAINT explorers_post_rescue_step_v2 CHECK(post_rescue_step BETWEEN 0 AND 11);
  END IF;
 END;
 $migration$;
CREATE INDEX IF NOT EXISTS explorers_campaign_account_idx ON mondria_explorers_campaigns(account_id,created_at,id);
CREATE TABLE IF NOT EXISTS mondria_explorers_campaign_expeditions (
 campaign_id UUID PRIMARY KEY REFERENCES mondria_explorers_campaigns(id) ON DELETE CASCADE,
 run_json JSONB NOT NULL CHECK(jsonb_typeof(run_json)='object'),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 );
ALTER TABLE mondria_explorers_campaign_expeditions ADD COLUMN IF NOT EXISTS first_rescue_json JSONB;
ALTER TABLE mondria_explorers_campaign_expeditions ADD COLUMN IF NOT EXISTS revisit_json JSONB;

ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS reunion_reward JSONB;

-- Native team cash ceiling (pret/pmd-red include/constants/item.h).
ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS team_money INTEGER NOT NULL DEFAULT 0 CHECK(team_money BETWEEN 0 AND 99999);
ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS thunderwave_cash_settled BOOLEAN NOT NULL DEFAULT FALSE;
-- Previously completed receipts were not spendable. Credit those once, never
-- infer new rewards from a client request or from dungeon status alone.
UPDATE mondria_explorers_campaigns
 SET team_money=team_money+CASE WHEN team_money<=99499 THEN 500 ELSE 0 END,
     thunderwave_cash_settled=TRUE
 WHERE NOT thunderwave_cash_settled AND thunderwave_step>=2
   AND thunderwave_reward->'poke'='500'::jsonb;

-- Permanent Friend Area ownership and reserve identities are independent of
-- expedition progression. Lazy initialization preserves existing campaigns.
CREATE TABLE IF NOT EXISTS mondria_explorers_team_areas (
 campaign_id UUID PRIMARY KEY REFERENCES mondria_explorers_campaigns(id) ON DELETE CASCADE,
 state_json JSONB NOT NULL CHECK(jsonb_typeof(state_json)='object'),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Mt. Steel return, reward receipt and next dawn are separate from older story indices.
ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS mt_steel_step INTEGER NOT NULL DEFAULT 0 CHECK(mt_steel_step BETWEEN 0 AND 3);
ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS mt_steel_reward JSONB;

-- Preserve the completed-return index 3; existing saves resume at the new morning.
DO $steel_followup$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='mondria_explorers_campaigns'::regclass AND conname='explorers_mt_steel_step_v2') THEN
  ALTER TABLE mondria_explorers_campaigns DROP CONSTRAINT IF EXISTS mondria_explorers_campaigns_mt_steel_step_check;
  ALTER TABLE mondria_explorers_campaigns ADD CONSTRAINT explorers_mt_steel_step_v2 CHECK(mt_steel_step BETWEEN 0 AND 7);
 END IF;
END;
$steel_followup$;

-- Post-Wigglytuff story, separate from existing completed Mt. Steel saves.
ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS sinister_step INTEGER NOT NULL DEFAULT 0 CHECK(sinister_step BETWEEN 0 AND 6);
ALTER TABLE mondria_explorers_campaigns ADD COLUMN IF NOT EXISTS sinister_clears INTEGER NOT NULL DEFAULT 0 CHECK(sinister_clears BETWEEN 0 AND 3);
