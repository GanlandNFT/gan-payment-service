# GAN Payment Service

Professional payment infrastructure for $GAN token transactions on Base.

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   X/Twitter     │     │  Alchemy        │     │   Supabase      │
│   Mentions      │────▶│  Webhooks       │────▶│   Database      │
└─────────────────┘     └─────────────────┘     └─────────────────┘
        │                       │                       │
        ▼                       ▼                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                    GAN Payment Worker                           │
│  - Order creation from X mentions                               │
│  - Payment verification via Transfer events                     │
│  - Auto-delivery after confirmation                             │
└─────────────────────────────────────────────────────────────────┘
```

## Configuration

| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_KEY` | Supabase service role key |
| `ALCHEMY_API_KEY` | Alchemy API key for Base |
| `ALCHEMY_WEBHOOK_SECRET` | Webhook signing secret |
| `PAYMENT_WALLET` | Wallet receiving $GAN payments |
| `GAN_TOKEN_ADDRESS` | $GAN ERC-20 contract on Base |

## Contracts

| Contract | Address | Chain |
|----------|---------|-------|
| **$GAN Token** | `0xc2fa8cfa51B02fDeb84Bb22d3c9519EAEB498b07` | Base |
| **Payment Wallet** | `0xc4EF7d096541338FBE007E146De4a7Cd99cb9e40` | Base |

## Database Schema (Supabase)

### `users` table
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  x_handle TEXT UNIQUE NOT NULL,
  x_id TEXT,
  wallet_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### `orders` table
```sql
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number SERIAL,
  requester_handle TEXT NOT NULL,
  requester_wallet TEXT,
  prompt TEXT NOT NULL,
  amount NUMERIC DEFAULT 500000,
  status TEXT DEFAULT 'pending_payment',
  tweet_id TEXT,
  reply_tweet_id TEXT,
  tx_hash TEXT,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  paid_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ
);

-- Index for payment matching
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_requester ON orders(requester_wallet);
```

### `transfers` table
```sql
CREATE TABLE transfers (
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

CREATE INDEX idx_transfers_from ON transfers(from_address);
CREATE INDEX idx_transfers_processed ON transfers(processed);
```

## Order Flow

1. **Order Created** - User mentions @GanlandNFT with prompt
2. **Payment Instructions** - GAN replies with wallet address + amount
3. **Payment Sent** - User sends 500,000 $GAN to payment wallet
4. **Transfer Detected** - Alchemy webhook fires on Transfer event
5. **Order Matched** - Service matches sender → pending order
6. **Art Generated** - Leonardo AI creates the image
7. **Delivery** - GAN replies with generated artwork

## Status Values

| Status | Description |
|--------|-------------|
| `pending_payment` | Awaiting $GAN transfer |
| `payment_received` | Transfer confirmed, generating art |
| `generating` | Leonardo AI processing |
| `delivered` | Art posted to X |
| `failed` | Generation failed |
| `refunded` | Payment returned |

## API Endpoints

### `POST /orders`
Create new order from X mention

### `POST /webhooks/alchemy`
Receive transfer notifications from Alchemy

### `GET /orders/:id`
Check order status

### `GET /users/:handle`
Get user info and order history

## Alchemy Webhook Setup

1. Go to [Alchemy Dashboard](https://dashboard.alchemy.com/)
2. Create webhook for **Address Activity**
3. Select **Base Mainnet**
4. Watch address: `0xc4EF7d096541338FBE007E146De4a7Cd99cb9e40`
5. Filter: ERC-20 transfers of `0xc2fa8cfa51B02fDeb84Bb22d3c9519EAEB498b07`

## Local Development

```bash
npm install
cp .env.example .env
# Fill in credentials
npm run dev
```

## Deployment

Deploy as Cloudflare Worker:
```bash
npx wrangler deploy
```

---

*Part of the Ganland ecosystem - https://github.com/GanlandNFT*
