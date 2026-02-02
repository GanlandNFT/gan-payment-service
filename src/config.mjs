// GAN Payment Service Configuration

export const config = {
  // Blockchain
  chain: 'base',
  chainId: 8453,
  
  // Contracts
  ganToken: '0xc2fa8cfa51B02fDeb84Bb22d3c9519EAEB498b07',
  paymentWallet: '0xc4EF7d096541338FBE007E146De4a7Cd99cb9e40',
  
  // Pricing (in $GAN tokens - 18 decimals)
  pricing: {
    standard: 500000n * 10n ** 18n,  // 500,000 $GAN
    premium: 1000000n * 10n ** 18n,  // 1,000,000 $GAN for priority
  },
  
  // Display pricing (human readable)
  displayPricing: {
    standard: '500,000 $GAN',
    premium: '1,000,000 $GAN',
  },
  
  // Free tier (no payment required)
  allowlist: [
    'iglivision',
    'arfractalicia', 
    'fractal_visions',
  ],
  
  // Order statuses
  statuses: {
    PENDING_PAYMENT: 'pending_payment',
    PAYMENT_RECEIVED: 'payment_received',
    GENERATING: 'generating',
    DELIVERED: 'delivered',
    FAILED: 'failed',
    REFUNDED: 'refunded',
  },
  
  // Timeouts
  paymentTimeout: 24 * 60 * 60 * 1000, // 24 hours to pay
  
  // RPC
  rpcUrl: 'https://base-mainnet.g.alchemy.com/v2/',
};

export default config;
