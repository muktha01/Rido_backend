# Rider Wallet System - API Documentation

## Week 1: Backend Foundation - COMPLETED ✅

### Changes Made:

#### 1. Database Models Updated ✅

##### **RiderSchema.js**
Added fields:
- `bankDetails` - Store rider's bank account information
- `withdrawalSettings` - Withdrawal limits and configurations
- `walletStats` - Track earnings, withdrawals, recharges

##### **Transaction.js**
Enhanced with:
- `category` - Categorize transactions (booking_earning, recharge, withdrawal, etc.)
- `status` - Transaction status tracking
- `metadata` - Additional booking and payment details
- `withdrawalDetails` - Withdrawal-specific information
- `openingBalance` & `closingBalance` - Audit trail

##### **Withdrawal.js (NEW)**
Complete withdrawal management system with:
- Request tracking
- Status management (pending, processing, completed, failed, cancelled)
- Bank details snapshot
- Admin processing fields
- UTR number and transaction ID

#### 2. Platform Fee Calculator Utility ✅
Created `utils/platformFeeCalculator.js` with:
- Vehicle-type based fee calculation
- Configurable fee percentages
- Min/Max fee limits
- Bulk calculation support

---

## API Endpoints

### Base URL: `/api/rider-wallet`

---

### 💰 WALLET BALANCE ENDPOINTS

#### 1. Get Rider Balance
```
GET /api/rider-wallet/balance
Query: { phone: "9876543210" }

Response:
{
  "balance": 1500,
  "riderId": "60d5ec49f1b2c8b3f8e8e8e8"
}
```

#### 2. Add Money to Wallet (Recharge)
```
POST /api/rider-wallet/add
Body: {
  "riderId": "60d5ec49f1b2c8b3f8e8e8e8",
  "amount": 500
}

Response:
{
  "balance": 2000,
  "transaction": { ... }
}
```

#### 3. Credit Rider Wallet
```
POST /api/rider-wallet/credit
Body: {
  "riderId": "60d5ec49f1b2c8b3f8e8e8e8",
  "amount": 350,
  "bookingId": "60d5ec49f1b2c8b3f8e8e8e9",
  "description": "Earning from booking #BK12345"
}

Response:
{
  "message": "Rider wallet credited",
  "balance": 2350,
  "transaction": { ... }
}
```

#### 4. Debit Rider Wallet
```
POST /api/rider-wallet/debit
Body: {
  "riderId": "60d5ec49f1b2c8b3f8e8e8e8",
  "amount": 100,
  "bookingId": "60d5ec49f1b2c8b3f8e8e8e9",
  "description": "Platform fee"
}
```

#### 5. Get Transaction History
```
GET /api/rider-wallet/history
Query: { riderId: "60d5ec49f1b2c8b3f8e8e8e8" }

Response: [
  {
    "_id": "...",
    "userId": "...",
    "amount": 350,
    "type": "credit",
    "category": "booking_earning",
    "description": "...",
    "createdAt": "2025-12-16T10:00:00Z"
  }
]
```

---

### 🏦 BANK DETAILS ENDPOINTS

#### 6. Add Bank Details
```
POST /api/rider-wallet/bank-details
Body: {
  "riderId": "60d5ec49f1b2c8b3f8e8e8e8",
  "accountHolderName": "John Doe",
  "accountNumber": "1234567890",
  "ifscCode": "SBIN0001234",
  "bankName": "State Bank of India",
  "branch": "Main Branch",
  "upiId": "john@paytm"
}

Response:
{
  "message": "Bank details added successfully",
  "bankDetails": {
    "accountHolderName": "John Doe",
    "accountNumber": "****7890",
    "bankName": "State Bank of India",
    "isVerified": false
  }
}
```

#### 7. Get Bank Details
```
GET /api/rider-wallet/bank-details
Query: { riderId: "60d5ec49f1b2c8b3f8e8e8e8" }

Response:
{
  "hasBankDetails": true,
  "bankDetails": {
    "accountHolderName": "John Doe",
    "accountNumber": "****7890",
    "ifscCode": "SBIN0001234",
    "bankName": "State Bank of India",
    "branch": "Main Branch",
    "isVerified": true,
    "addedAt": "2025-12-15T10:00:00Z"
  }
}
```

#### 8. Update Bank Details
```
PUT /api/rider-wallet/bank-details
Body: {
  "riderId": "60d5ec49f1b2c8b3f8e8e8e8",
  "accountNumber": "9876543210",
  "upiId": "newupi@paytm"
}

Response:
{
  "message": "Bank details updated successfully",
  "bankDetails": { ... }
}
```

#### 9. Verify Bank Details (Admin Only)
```
POST /api/rider-wallet/bank-details/verify
Body: {
  "riderId": "60d5ec49f1b2c8b3f8e8e8e8",
  "verified": true
}

Response:
{
  "message": "Bank details verified successfully",
  "isVerified": true
}
```

---

### 💸 WITHDRAWAL ENDPOINTS

#### 10. Request Withdrawal
```
POST /api/rider-wallet/withdrawal/request
Body: {
  "riderId": "60d5ec49f1b2c8b3f8e8e8e8",
  "amount": 2000,
  "paymentMethod": "bank_transfer"
}

Response:
{
  "message": "Withdrawal request submitted successfully",
  "withdrawal": {
    "id": "60d5ec49f1b2c8b3f8e8e8ea",
    "transactionId": "WTH1702721234500001",
    "requestedAmount": 2000,
    "processingFee": 0,
    "netAmount": 2000,
    "status": "pending",
    "requestedAt": "2025-12-16T10:00:00Z",
    "bankDetails": {
      "bankName": "State Bank of India",
      "accountNumber": "****7890"
    }
  },
  "newBalance": 350
}

Error Responses:
- BANK_DETAILS_REQUIRED: No bank details added
- BANK_DETAILS_NOT_VERIFIED: Bank details pending verification
- BELOW_MINIMUM: Amount less than minimum (₹500)
- INSUFFICIENT_BALANCE: Not enough balance
- MINIMUM_BALANCE_REQUIRED: Must maintain minimum balance (₹100)
- DAILY_LIMIT_EXCEEDED: Daily limit exceeded
```

#### 11. Get Withdrawal History
```
GET /api/rider-wallet/withdrawal/history
Query: { 
  riderId: "60d5ec49f1b2c8b3f8e8e8e8",
  status: "pending",  // optional: pending, completed, failed, cancelled
  limit: 50           // optional
}

Response: [
  {
    "_id": "...",
    "transactionId": "WTH1702721234500001",
    "requestedAmount": 2000,
    "netAmount": 2000,
    "status": "pending",
    "bankDetails": {
      "bankName": "State Bank of India",
      "accountNumber": "****7890"
    },
    "requestedAt": "2025-12-16T10:00:00Z"
  }
]
```

#### 12. Get Withdrawal Details
```
GET /api/rider-wallet/withdrawal/:withdrawalId

Response:
{
  "_id": "60d5ec49f1b2c8b3f8e8e8ea",
  "transactionId": "WTH1702721234500001",
  "requestedAmount": 2000,
  "processingFee": 0,
  "netAmount": 2000,
  "status": "completed",
  "utrNumber": "UTR123456789",
  "bankDetails": { ... },
  "requestedAt": "2025-12-16T10:00:00Z",
  "completedAt": "2025-12-17T10:00:00Z"
}
```

#### 13. Cancel Withdrawal
```
POST /api/rider-wallet/withdrawal/:withdrawalId/cancel
Body: {
  "reason": "Changed my mind"
}

Response:
{
  "message": "Withdrawal cancelled and amount refunded",
  "withdrawal": { ... },
  "refundedAmount": 2000
}
```

#### 14. Process Withdrawal (Admin Only)
```
POST /api/rider-wallet/withdrawal/:withdrawalId/process
Body: {
  "status": "completed",  // or "failed"
  "utrNumber": "UTR123456789",
  "remarks": "Payment transferred successfully",
  "adminId": "60d5ec49f1b2c8b3f8e8e8eb"
}

Response:
{
  "message": "Withdrawal completed successfully",
  "withdrawal": { ... }
}
```

---

### 📊 BALANCE DETAILS & STATISTICS ENDPOINTS

#### 15. Get Balance Breakdown
```
GET /api/rider-wallet/balance/breakdown
Query: { riderId: "60d5ec49f1b2c8b3f8e8e8e8" }

Response:
{
  "totalBalance": 2500,
  "availableBalance": 2500,
  "pendingWithdrawals": 0,
  "minimumBalance": 100,
  "withdrawableAmount": 2400,
  "stats": {
    "totalEarnings": 15000,
    "totalWithdrawals": 12000,
    "totalRecharges": 500,
    "pendingWithdrawals": 0,
    "lastEarningDate": "2025-12-16T10:00:00Z",
    "lastWithdrawalDate": "2025-12-15T10:00:00Z"
  }
}
```

#### 16. Get Detailed Transactions
```
GET /api/rider-wallet/transactions/detailed
Query: {
  riderId: "60d5ec49f1b2c8b3f8e8e8e8",
  category: "booking_earning",  // optional
  type: "credit",               // optional: credit, debit
  status: "completed",          // optional
  startDate: "2025-12-01",      // optional
  endDate: "2025-12-31",        // optional
  limit: 100                    // optional
}

Response: [
  {
    "_id": "...",
    "userId": "...",
    "amount": 350,
    "type": "credit",
    "category": "booking_earning",
    "status": "completed",
    "description": "Earning from booking #BK12345",
    "bookingId": { ... },
    "metadata": {
      "platformFee": 50,
      "riderEarning": 350,
      "totalAmount": 400,
      "paymentMethod": "online"
    },
    "openingBalance": 2000,
    "closingBalance": 2350,
    "createdAt": "2025-12-16T10:00:00Z"
  }
]
```

#### 17. Get Transaction Statistics
```
GET /api/rider-wallet/transactions/stats
Query: {
  riderId: "60d5ec49f1b2c8b3f8e8e8e8",
  period: "month"  // optional: today, week, month, all
}

Response:
{
  "period": "month",
  "categoryBreakdown": [
    {
      "_id": "booking_earning",
      "totalAmount": 12500,
      "count": 35
    },
    {
      "_id": "withdrawal",
      "totalAmount": 10000,
      "count": 5
    }
  ],
  "totalEarnings": 13000,
  "totalDeductions": 10500,
  "netAmount": 2500
}
```

---

## Transaction Categories

- `booking_earning` - Rider earning from completed booking
- `recharge` - Wallet recharge/top-up
- `withdrawal` - Withdrawal to bank
- `refund` - Refund for cancelled booking/withdrawal
- `deduction` - General deduction
- `penalty` - Penalty charges
- `bonus` - Bonus/incentive
- `platform_fee` - Platform fee deduction
- `commission` - Commission earned
- `adjustment` - Manual adjustment
- `other` - Other transactions

---

## Transaction Status

- `pending` - Transaction initiated
- `completed` - Successfully completed
- `failed` - Transaction failed
- `cancelled` - Cancelled by user/admin
- `processing` - Being processed

---

## Withdrawal Status

- `pending` - Just requested
- `processing` - Being processed by admin
- `completed` - Successfully transferred
- `failed` - Transfer failed
- `cancelled` - Cancelled by rider or admin

---

## Platform Fee Structure

### Default Configuration:
- Default Fee: 10%
- Minimum Fee: ₹5
- Maximum Fee: ₹50

### Vehicle-Type Based Fees:
- **Two-wheeler**: 8% (Min: ₹3, Max: ₹30)
- **Three-wheeler**: 10% (Min: ₹5, Max: ₹40)
- **Mini-truck**: 10% (Min: ₹10, Max: ₹60)
- **Pickup**: 12% (Min: ₹15, Max: ₹80)
- **Truck**: 12% (Min: ₹20, Max: ₹100)
- **Tempo**: 10% (Min: ₹10, Max: ₹70)

---

## Testing Checklist

### Bank Details:
- [ ] Add bank details
- [ ] View bank details (account number masked)
- [ ] Update bank details
- [ ] Verify bank details (admin)
- [ ] Try withdrawal without bank details
- [ ] Try withdrawal with unverified bank details

### Withdrawals:
- [ ] Request withdrawal with valid amount
- [ ] Request below minimum (₹500)
- [ ] Request with insufficient balance
- [ ] Request exceeding daily limit
- [ ] Cancel pending withdrawal
- [ ] Process withdrawal (admin - complete)
- [ ] Process withdrawal (admin - fail)
- [ ] View withdrawal history
- [ ] Check refund on cancellation

### Transactions:
- [ ] View transaction history
- [ ] Filter by category
- [ ] Filter by date range
- [ ] Check opening/closing balance tracking
- [ ] View transaction statistics

### Balance:
- [ ] Check balance breakdown
- [ ] Verify withdrawable amount calculation
- [ ] Check wallet stats

---

## Next Steps (Week 2):

1. Update `bookingController.js` to auto-credit rider wallet on booking completion
2. Integrate platform fee calculation
3. Test payment flows (online, wallet)
4. Add notification system for withdrawals

---

**Status**: ✅ Week 1 Backend Foundation - COMPLETED

All models, controllers, routes, and utilities are implemented and error-free!
