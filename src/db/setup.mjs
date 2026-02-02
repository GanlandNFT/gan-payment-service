#!/usr/bin/env node
/**
 * Database Setup Script
 * Run this to create tables in Supabase
 * 
 * Usage:
 *   SUPABASE_URL=... SUPABASE_KEY=... node src/db/setup.mjs
 * 
 * Or run the SQL directly in Supabase Dashboard > SQL Editor
 */

const SCHEMA = `
-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  x_handle TEXT UNIQUE NOT NULL,
  x_id TEXT,
  wallet_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Orders table  
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number SERIAL,
  requester_handle TEXT NOT NULL,
  requester_wallet TEXT,
  prompt TEXT NOT NULL,
  amount NUMERIC DEFAULT 500000000000000000000000,
  status TEXT DEFAULT 'pending_payment',
  tweet_id TEXT,
  reply_tweet_id TEXT,
  tx_hash TEXT,
  image_url TEXT,
  failure_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  paid_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ
);

-- Transfers table
CREATE TABLE IF NOT EXISTS transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tx_hash TEXT UNIQUE NOT NULL,
  from_address TEXT NOT NULL,
  to_address TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  block_number BIGINT,
  matched_order_id UUID REFERENCES orders(id),
  processed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_handle ON users(x_handle);
CREATE INDEX IF NOT EXISTS idx_users_wallet ON users(wallet_address);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_requester ON orders(requester_handle);
CREATE INDEX IF NOT EXISTS idx_orders_wallet ON orders(requester_wallet);
CREATE INDEX IF NOT EXISTS idx_transfers_from ON transfers(from_address);
CREATE INDEX IF NOT EXISTS idx_transfers_processed ON transfers(processed);
CREATE INDEX IF NOT EXISTS idx_transfers_matched ON transfers(matched_order_id);

-- Enable Row Level Security (optional but recommended)
-- ALTER TABLE users ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE transfers ENABLE ROW LEVEL SECURITY;
`;

async function setup() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_KEY;
  
  if (!supabaseUrl || !supabaseKey) {
    console.log('=== GAN Payment Service - Database Schema ===\n');
    console.log('Copy and paste this SQL into Supabase Dashboard > SQL Editor:\n');
    console.log(SCHEMA);
    console.log('\n=== End of Schema ===');
    return;
  }
  
  // If credentials provided, try to run via Supabase
  const { createClient } = await import('@supabase/supabase-js');
  const supabase = createClient(supabaseUrl, supabaseKey);
  
  console.log('Running schema setup...');
  
  // Note: Supabase JS client can't run raw SQL directly
  // You need to use the SQL Editor in the dashboard
  // or use the Management API
  console.log('Please run the schema SQL in Supabase Dashboard > SQL Editor');
  console.log('\nSchema:');
  console.log(SCHEMA);
}

setup().catch(console.error);

export { SCHEMA };
