// Order Management Service
import config from './config.mjs';
import db from './db.mjs';

/**
 * Create a new art order
 */
export async function createOrder(xHandle, prompt, tweetId = null, walletAddress = null) {
  // Check if user is in allowlist (free tier)
  const isFree = config.allowlist.includes(xHandle.toLowerCase());
  
  // Create or update user
  const user = await db.createUser(xHandle, null, walletAddress);
  
  // Create the order
  const order = await db.createOrder(xHandle, prompt, tweetId);
  
  // If wallet provided, attach it to order
  if (walletAddress) {
    await db.setOrderWallet(order.id, walletAddress);
  }
  
  // If allowlisted, mark as paid immediately
  if (isFree) {
    await db.updateOrderStatus(order.id, 'payment_received', {
      tx_hash: 'allowlist',
    });
  }
  
  return {
    order,
    user,
    isFree,
    paymentRequired: !isFree,
    paymentAmount: config.displayPricing.standard,
    paymentWallet: config.paymentWallet,
  };
}

/**
 * Get order status
 */
export async function getOrderStatus(orderId) {
  const order = await db.getOrder(orderId);
  
  if (!order) {
    return null;
  }
  
  return {
    id: order.id,
    orderNumber: order.order_number,
    status: order.status,
    prompt: order.prompt,
    createdAt: order.created_at,
    paidAt: order.paid_at,
    deliveredAt: order.delivered_at,
    imageUrl: order.image_url,
    txHash: order.tx_hash,
  };
}

/**
 * Get user's orders
 */
export async function getUserOrders(xHandle) {
  const user = await db.getUser(xHandle);
  
  if (!user) {
    return { user: null, orders: [] };
  }
  
  const { data: orders } = await db.getDb()
    .from('orders')
    .select('*')
    .eq('requester_handle', xHandle.toLowerCase())
    .order('created_at', { ascending: false })
    .limit(20);
  
  return { user, orders: orders || [] };
}

/**
 * Update order with wallet address (when user replies with their wallet)
 */
export async function attachWalletToOrder(orderId, walletAddress) {
  const order = await db.setOrderWallet(orderId, walletAddress);
  
  // Also update user's wallet
  await db.updateUserWallet(order.requester_handle, walletAddress);
  
  return order;
}

/**
 * Mark order as generating (art in progress)
 */
export async function markGenerating(orderId) {
  return db.updateOrderStatus(orderId, 'generating');
}

/**
 * Mark order as delivered
 */
export async function markDelivered(orderId, imageUrl, replyTweetId = null) {
  return db.updateOrderStatus(orderId, 'delivered', {
    image_url: imageUrl,
    reply_tweet_id: replyTweetId,
  });
}

/**
 * Mark order as failed
 */
export async function markFailed(orderId, reason = null) {
  return db.updateOrderStatus(orderId, 'failed', {
    failure_reason: reason,
  });
}

/**
 * Get pending orders ready for generation (paid but not started)
 */
export async function getReadyOrders() {
  const { data: orders } = await db.getDb()
    .from('orders')
    .select('*')
    .eq('status', 'payment_received')
    .order('paid_at', { ascending: true });
  
  return orders || [];
}

/**
 * Generate payment instructions message
 */
export function getPaymentInstructions(order) {
  return `🎨 Order #${order.order_number || order.id.slice(0, 8)} created!

To complete your order, send:
💰 ${config.displayPricing.standard}

To wallet:
📍 ${config.paymentWallet}

On Base network.

Reply with your wallet address once sent, and I'll generate your art!

Track $GAN: basescan.org/token/${config.ganToken}`;
}

/**
 * Generate order confirmation message
 */
export function getPaymentConfirmation(order) {
  return `✅ Payment received for Order #${order.order_number || order.id.slice(0, 8)}!

TX: basescan.org/tx/${order.tx_hash}

🎨 Generating your art now...`;
}

export default {
  createOrder,
  getOrderStatus,
  getUserOrders,
  attachWalletToOrder,
  markGenerating,
  markDelivered,
  markFailed,
  getReadyOrders,
  getPaymentInstructions,
  getPaymentConfirmation,
};
