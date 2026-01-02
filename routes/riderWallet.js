const express = require('express');
const router = express.Router();
const { 
  getRiderBalance, 
  creditRiderWallet, 
  debitRiderWallet, 
  getRiderWalletHistory,
  addMoneyToRider,
  // Bank Details
  addBankDetails,
  getBankDetails,
  updateBankDetails,
  verifyBankDetails,
  // Withdrawals
  requestWithdrawal,
  getWithdrawalHistory,
  getWithdrawalDetails,
  cancelWithdrawal,
  processWithdrawal,
  // Balance & Stats
  getBalanceBreakdown,
  getDetailedTransactions,
  getTransactionStats
} = require('../controllers/riderWalletController');

// ============================================
// WALLET BALANCE ROUTES
// ============================================
router.get('/balance', getRiderBalance);
router.post('/add', addMoneyToRider);
router.post('/credit', creditRiderWallet);
router.post('/debit', debitRiderWallet);
router.get('/history', getRiderWalletHistory);

// ============================================
// BANK DETAILS ROUTES
// ============================================
router.post('/bank-details', addBankDetails);
router.get('/bank-details', getBankDetails);
router.put('/bank-details', updateBankDetails);
router.post('/bank-details/verify', verifyBankDetails); // Admin only

// ============================================
// WITHDRAWAL ROUTES
// ============================================
router.post('/withdrawal/request', requestWithdrawal);
router.get('/withdrawal/history', getWithdrawalHistory);
router.get('/withdrawal/:withdrawalId', getWithdrawalDetails);
router.post('/withdrawal/:withdrawalId/cancel', cancelWithdrawal);
router.post('/withdrawal/:withdrawalId/process', processWithdrawal); // Admin only

// ============================================
// BALANCE DETAILS & STATISTICS ROUTES
// ============================================
router.get('/balance/breakdown', getBalanceBreakdown);
router.get('/transactions/detailed', getDetailedTransactions);
router.get('/transactions/stats', getTransactionStats);

module.exports = router;
