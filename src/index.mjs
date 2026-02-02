#!/usr/bin/env node
/**
 * GAN Payment Service - Local Entry Point
 * 
 * For development and testing. Production uses the Cloudflare Worker.
 */

import config from './config.mjs';
import db from './db.mjs';
import orders from './orders.mjs';
import monitor from './monitor.mjs';

console.log(`
╔═══════════════════════════════════════════╗
║       GAN Payment Service v1.0.0          ║
╠═══════════════════════════════════════════╣
║  Chain:    ${config.chain.padEnd(30)}║
║  Token:    ${config.ganToken.slice(0, 10)}...${config.ganToken.slice(-6).padEnd(18)}║
║  Wallet:   ${config.paymentWallet.slice(0, 10)}...${config.paymentWallet.slice(-6).padEnd(18)}║
║  Pricing:  ${config.displayPricing.standard.padEnd(30)}║
╚═══════════════════════════════════════════╝
`);

// Export for use as library
export { config, db, orders, monitor };
export default { config, db, orders, monitor };
