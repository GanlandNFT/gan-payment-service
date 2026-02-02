// Cloudflare Worker Entry Point
// Deploy: npx wrangler deploy

import { webhookHandler } from './webhook.mjs';
import orders from './orders.mjs';
import db from './db.mjs';
import config from './config.mjs';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    
    // Initialize database
    if (env.SUPABASE_URL && env.SUPABASE_KEY) {
      db.initDb(env.SUPABASE_URL, env.SUPABASE_KEY);
    }
    
    // CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-alchemy-signature',
    };
    
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }
    
    try {
      // Route handling
      const path = url.pathname;
      
      // Health check
      if (path === '/' || path === '/health') {
        return jsonResponse({ 
          status: 'ok', 
          service: 'gan-payment-service',
          version: '1.0.0',
        }, corsHeaders);
      }
      
      // Alchemy webhook
      if (path === '/webhooks/alchemy' && request.method === 'POST') {
        return webhookHandler(request, env);
      }
      
      // Create order
      if (path === '/orders' && request.method === 'POST') {
        const body = await request.json();
        const { xHandle, prompt, tweetId, walletAddress } = body;
        
        if (!xHandle || !prompt) {
          return jsonResponse({ error: 'Missing xHandle or prompt' }, corsHeaders, 400);
        }
        
        const result = await orders.createOrder(xHandle, prompt, tweetId, walletAddress);
        return jsonResponse(result, corsHeaders);
      }
      
      // Get order status
      if (path.startsWith('/orders/') && request.method === 'GET') {
        const orderId = path.split('/')[2];
        const status = await orders.getOrderStatus(orderId);
        
        if (!status) {
          return jsonResponse({ error: 'Order not found' }, corsHeaders, 404);
        }
        
        return jsonResponse(status, corsHeaders);
      }
      
      // Get user orders
      if (path.startsWith('/users/') && request.method === 'GET') {
        const xHandle = path.split('/')[2];
        const result = await orders.getUserOrders(xHandle);
        return jsonResponse(result, corsHeaders);
      }
      
      // Attach wallet to order
      if (path.startsWith('/orders/') && path.endsWith('/wallet') && request.method === 'POST') {
        const orderId = path.split('/')[2];
        const body = await request.json();
        const { walletAddress } = body;
        
        if (!walletAddress) {
          return jsonResponse({ error: 'Missing walletAddress' }, corsHeaders, 400);
        }
        
        const order = await orders.attachWalletToOrder(orderId, walletAddress);
        return jsonResponse(order, corsHeaders);
      }
      
      // Get ready orders (for generation worker)
      if (path === '/orders/ready' && request.method === 'GET') {
        // Simple API key auth
        const apiKey = request.headers.get('x-api-key');
        if (apiKey !== env.SERVICE_API_KEY) {
          return jsonResponse({ error: 'Unauthorized' }, corsHeaders, 401);
        }
        
        const readyOrders = await orders.getReadyOrders();
        return jsonResponse({ orders: readyOrders }, corsHeaders);
      }
      
      // Config (public)
      if (path === '/config') {
        return jsonResponse({
          paymentWallet: config.paymentWallet,
          ganToken: config.ganToken,
          chain: config.chain,
          chainId: config.chainId,
          pricing: config.displayPricing,
        }, corsHeaders);
      }
      
      // 404
      return jsonResponse({ error: 'Not found' }, corsHeaders, 404);
      
    } catch (error) {
      console.error('Worker error:', error);
      return jsonResponse({ error: error.message }, corsHeaders, 500);
    }
  },
};

function jsonResponse(data, corsHeaders, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}
