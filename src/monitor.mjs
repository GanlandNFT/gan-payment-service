#!/usr/bin/env node
// Payment Monitor - Watches for $GAN transfers to payment wallet
// Uses Alchemy API to poll for Transfer events

import { createPublicClient, http, parseAbiItem } from 'viem';
import { base } from 'viem/chains';
import config from './config.mjs';
import db from './db.mjs';

// ERC-20 Transfer event
const TRANSFER_EVENT = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)');

let lastProcessedBlock = 0n;

/**
 * Initialize the monitor
 */
export async function initMonitor(supabaseUrl, supabaseKey, alchemyKey) {
  // Initialize database
  db.initDb(supabaseUrl, supabaseKey);
  
  // Create Alchemy client
  const client = createPublicClient({
    chain: base,
    transport: http(`${config.rpcUrl}${alchemyKey}`),
  });
  
  // Get current block
  const currentBlock = await client.getBlockNumber();
  lastProcessedBlock = currentBlock - 100n; // Start from 100 blocks ago
  
  console.log(`[Monitor] Initialized. Starting from block ${lastProcessedBlock}`);
  
  return { client, db };
}

/**
 * Check for new transfers to payment wallet
 */
export async function checkTransfers(client) {
  const currentBlock = await client.getBlockNumber();
  
  if (currentBlock <= lastProcessedBlock) {
    return [];
  }
  
  console.log(`[Monitor] Scanning blocks ${lastProcessedBlock + 1n} to ${currentBlock}`);
  
  // Get Transfer events for $GAN token to our payment wallet
  const logs = await client.getLogs({
    address: config.ganToken,
    event: TRANSFER_EVENT,
    args: {
      to: config.paymentWallet,
    },
    fromBlock: lastProcessedBlock + 1n,
    toBlock: currentBlock,
  });
  
  const transfers = [];
  
  for (const log of logs) {
    const { from, to, value } = log.args;
    
    console.log(`[Monitor] Found transfer: ${from} → ${value.toString()} $GAN`);
    
    // Record the transfer
    const transfer = await db.recordTransfer(
      log.transactionHash,
      from,
      to,
      value,
      Number(log.blockNumber)
    );
    
    transfers.push(transfer);
  }
  
  lastProcessedBlock = currentBlock;
  return transfers;
}

/**
 * Match transfers to pending orders
 */
export async function matchTransfers() {
  const unprocessed = await db.getUnprocessedTransfers();
  const matched = [];
  
  for (const transfer of unprocessed) {
    // Find pending orders from this wallet
    const pendingOrders = await db.getPendingOrdersByWallet(transfer.from_address);
    
    if (pendingOrders.length === 0) {
      // No direct wallet match - check if we can match by looking up user
      console.log(`[Monitor] No pending orders for wallet ${transfer.from_address}`);
      continue;
    }
    
    // Check if amount is sufficient (500k $GAN = 500000 * 10^18)
    const amount = BigInt(transfer.amount);
    const required = config.pricing.standard;
    
    if (amount < required) {
      console.log(`[Monitor] Insufficient payment: ${amount} < ${required}`);
      continue;
    }
    
    // Match to oldest pending order
    const order = pendingOrders[0];
    
    await db.matchTransferToOrder(transfer.id, order.id);
    await db.updateOrderStatus(order.id, 'payment_received', {
      tx_hash: transfer.tx_hash,
    });
    
    console.log(`[Monitor] Matched transfer ${transfer.tx_hash} to order ${order.id}`);
    matched.push({ transfer, order });
  }
  
  return matched;
}

/**
 * Run the monitor loop
 */
export async function runMonitorLoop(client, intervalMs = 30000) {
  console.log(`[Monitor] Starting loop (interval: ${intervalMs}ms)`);
  
  const tick = async () => {
    try {
      const transfers = await checkTransfers(client);
      if (transfers.length > 0) {
        const matched = await matchTransfers();
        console.log(`[Monitor] Processed ${transfers.length} transfers, matched ${matched.length}`);
      }
    } catch (error) {
      console.error('[Monitor] Error:', error.message);
    }
  };
  
  // Initial check
  await tick();
  
  // Continue polling
  setInterval(tick, intervalMs);
}

// CLI entry point
if (import.meta.url === `file://${process.argv[1]}`) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_KEY;
  const alchemyKey = process.env.ALCHEMY_API_KEY;
  
  if (!supabaseUrl || !supabaseKey || !alchemyKey) {
    console.error('Missing required env vars: SUPABASE_URL, SUPABASE_KEY, ALCHEMY_API_KEY');
    process.exit(1);
  }
  
  const { client } = await initMonitor(supabaseUrl, supabaseKey, alchemyKey);
  await runMonitorLoop(client);
}

export default {
  initMonitor,
  checkTransfers,
  matchTransfers,
  runMonitorLoop,
};
