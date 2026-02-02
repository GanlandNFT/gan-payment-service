// Alchemy Webhook Handler
// Receives Address Activity notifications for $GAN transfers

import { createHmac } from 'crypto';
import config from './config.mjs';
import db from './db.mjs';

/**
 * Verify Alchemy webhook signature
 */
export function verifySignature(payload, signature, secret) {
  const hmac = createHmac('sha256', secret);
  hmac.update(payload);
  const expectedSignature = hmac.digest('hex');
  return signature === expectedSignature;
}

/**
 * Process Alchemy Address Activity webhook
 * 
 * Webhook payload structure:
 * {
 *   "webhookId": "...",
 *   "id": "...",
 *   "createdAt": "2024-01-01T00:00:00.000Z",
 *   "type": "ADDRESS_ACTIVITY",
 *   "event": {
 *     "network": "BASE_MAINNET",
 *     "activity": [{
 *       "fromAddress": "0x...",
 *       "toAddress": "0x...",
 *       "blockNum": "0x...",
 *       "hash": "0x...",
 *       "value": 0,
 *       "asset": "GAN",
 *       "category": "erc20",
 *       "rawContract": {
 *         "rawValue": "0x...",
 *         "address": "0x...",
 *         "decimals": 18
 *       }
 *     }]
 *   }
 * }
 */
export async function handleWebhook(payload) {
  const { event } = payload;
  
  if (!event || !event.activity) {
    console.log('[Webhook] No activity in payload');
    return { processed: 0 };
  }
  
  const results = [];
  
  for (const activity of event.activity) {
    // Only process ERC-20 transfers
    if (activity.category !== 'erc20') continue;
    
    // Only process $GAN token
    const tokenAddress = activity.rawContract?.address?.toLowerCase();
    if (tokenAddress !== config.ganToken.toLowerCase()) continue;
    
    // Only process transfers TO our payment wallet
    if (activity.toAddress?.toLowerCase() !== config.paymentWallet.toLowerCase()) continue;
    
    console.log(`[Webhook] Processing transfer from ${activity.fromAddress}`);
    
    // Parse the raw value (hex string to BigInt)
    const rawValue = activity.rawContract?.rawValue || '0x0';
    const amount = BigInt(rawValue);
    const blockNumber = parseInt(activity.blockNum, 16);
    
    // Record the transfer
    const transfer = await db.recordTransfer(
      activity.hash,
      activity.fromAddress,
      activity.toAddress,
      amount,
      blockNumber
    );
    
    // Try to match to pending order
    const matched = await matchTransferToOrder(transfer);
    
    results.push({
      txHash: activity.hash,
      from: activity.fromAddress,
      amount: amount.toString(),
      matched: !!matched,
    });
  }
  
  return { processed: results.length, results };
}

/**
 * Match a transfer to a pending order
 */
async function matchTransferToOrder(transfer) {
  // Find pending orders from this wallet
  const pendingOrders = await db.getPendingOrdersByWallet(transfer.from_address);
  
  if (pendingOrders.length === 0) {
    console.log(`[Webhook] No pending orders for ${transfer.from_address}`);
    return null;
  }
  
  // Verify payment amount
  const amount = BigInt(transfer.amount);
  const required = config.pricing.standard;
  
  if (amount < required) {
    console.log(`[Webhook] Insufficient: ${amount} < ${required}`);
    return null;
  }
  
  // Match to oldest pending order (FIFO)
  const order = pendingOrders[0];
  
  await db.matchTransferToOrder(transfer.id, order.id);
  await db.updateOrderStatus(order.id, 'payment_received', {
    tx_hash: transfer.tx_hash,
  });
  
  console.log(`[Webhook] Matched to order ${order.id}`);
  
  return order;
}

/**
 * Express/Cloudflare Worker compatible handler
 */
export async function webhookHandler(request, env) {
  // Initialize DB if env provided (Cloudflare Worker)
  if (env?.SUPABASE_URL && env?.SUPABASE_KEY) {
    db.initDb(env.SUPABASE_URL, env.SUPABASE_KEY);
  }
  
  // Get signature from headers
  const signature = request.headers.get('x-alchemy-signature');
  const body = await request.text();
  
  // Verify signature if secret is configured
  if (env?.ALCHEMY_WEBHOOK_SECRET) {
    if (!verifySignature(body, signature, env.ALCHEMY_WEBHOOK_SECRET)) {
      return new Response('Invalid signature', { status: 401 });
    }
  }
  
  try {
    const payload = JSON.parse(body);
    const result = await handleWebhook(payload);
    return new Response(JSON.stringify(result), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Webhook] Error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export default {
  verifySignature,
  handleWebhook,
  webhookHandler,
};
