// Supabase Database Client
import { createClient } from '@supabase/supabase-js';

let supabase = null;

export function initDb(url, key) {
  supabase = createClient(url, key);
  return supabase;
}

export function getDb() {
  if (!supabase) {
    throw new Error('Database not initialized. Call initDb() first.');
  }
  return supabase;
}

// ============ USERS ============

export async function getUser(xHandle) {
  const { data, error } = await getDb()
    .from('users')
    .select('*')
    .eq('x_handle', xHandle.toLowerCase())
    .single();
  
  if (error && error.code !== 'PGRST116') throw error;
  return data;
}

export async function createUser(xHandle, xId = null, walletAddress = null) {
  const { data, error } = await getDb()
    .from('users')
    .upsert({
      x_handle: xHandle.toLowerCase(),
      x_id: xId,
      wallet_address: walletAddress?.toLowerCase(),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'x_handle' })
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function updateUserWallet(xHandle, walletAddress) {
  const { data, error } = await getDb()
    .from('users')
    .update({ 
      wallet_address: walletAddress.toLowerCase(),
      updated_at: new Date().toISOString(),
    })
    .eq('x_handle', xHandle.toLowerCase())
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

// ============ ORDERS ============

export async function createOrder(requesterHandle, prompt, tweetId = null) {
  const { data, error } = await getDb()
    .from('orders')
    .insert({
      requester_handle: requesterHandle.toLowerCase(),
      prompt,
      tweet_id: tweetId,
      status: 'pending_payment',
    })
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function getOrder(orderId) {
  const { data, error } = await getDb()
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();
  
  if (error) throw error;
  return data;
}

export async function getOrderByTweet(tweetId) {
  const { data, error } = await getDb()
    .from('orders')
    .select('*')
    .eq('tweet_id', tweetId)
    .single();
  
  if (error && error.code !== 'PGRST116') throw error;
  return data;
}

export async function getPendingOrdersByWallet(walletAddress) {
  const { data, error } = await getDb()
    .from('orders')
    .select('*')
    .eq('requester_wallet', walletAddress.toLowerCase())
    .eq('status', 'pending_payment')
    .order('created_at', { ascending: true });
  
  if (error) throw error;
  return data || [];
}

export async function getPendingOrdersByHandle(xHandle) {
  const { data, error } = await getDb()
    .from('orders')
    .select('*')
    .eq('requester_handle', xHandle.toLowerCase())
    .eq('status', 'pending_payment')
    .order('created_at', { ascending: true });
  
  if (error) throw error;
  return data || [];
}

export async function updateOrderStatus(orderId, status, extra = {}) {
  const update = { status, ...extra };
  
  if (status === 'payment_received') {
    update.paid_at = new Date().toISOString();
  } else if (status === 'delivered') {
    update.delivered_at = new Date().toISOString();
  }
  
  const { data, error } = await getDb()
    .from('orders')
    .update(update)
    .eq('id', orderId)
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function setOrderWallet(orderId, walletAddress) {
  const { data, error } = await getDb()
    .from('orders')
    .update({ requester_wallet: walletAddress.toLowerCase() })
    .eq('id', orderId)
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

// ============ TRANSFERS ============

export async function recordTransfer(txHash, fromAddress, toAddress, amount, blockNumber) {
  const { data, error } = await getDb()
    .from('transfers')
    .upsert({
      tx_hash: txHash,
      from_address: fromAddress.toLowerCase(),
      to_address: toAddress.toLowerCase(),
      amount: amount.toString(),
      block_number: blockNumber,
    }, { onConflict: 'tx_hash' })
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function matchTransferToOrder(transferId, orderId) {
  const { data, error } = await getDb()
    .from('transfers')
    .update({ 
      matched_order_id: orderId,
      processed: true,
    })
    .eq('id', transferId)
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function getUnprocessedTransfers() {
  const { data, error } = await getDb()
    .from('transfers')
    .select('*')
    .eq('processed', false)
    .order('created_at', { ascending: true });
  
  if (error) throw error;
  return data || [];
}

export default {
  initDb,
  getDb,
  getUser,
  createUser,
  updateUserWallet,
  createOrder,
  getOrder,
  getOrderByTweet,
  getPendingOrdersByWallet,
  getPendingOrdersByHandle,
  updateOrderStatus,
  setOrderWallet,
  recordTransfer,
  matchTransferToOrder,
  getUnprocessedTransfers,
};
