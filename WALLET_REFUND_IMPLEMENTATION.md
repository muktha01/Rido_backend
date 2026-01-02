# Wallet Refund Implementation - Complete Guide

## Overview
This implementation ensures that customer wallet payments are properly handled for bookings that fail, timeout, or are cancelled. All wallet deductions now happen at booking creation, and automatic refunds are processed for various failure scenarios.

---

## 🎯 Key Changes

### 1. **Wallet Deduction Moved to Booking Creation**
**File:** `controllers/bookingController.js` (createBooking function)

**What changed:**
- Wallet amount is now deducted **immediately** when a booking is created
- If customer has insufficient balance, booking creation is **rolled back**
- A flag `walletDeductedAtCreation` is set to track this

**Benefits:**
- Prevents duplicate deductions
- Ensures customers can't book without sufficient funds
- Makes refund logic clearer

**Code Location:** Lines ~745-845

---

### 2. **Auto-Refund on 5-Minute Timeout**
**File:** `controllers/bookingController.js` (createBooking function - setTimeout)

**What changed:**
- When a booking times out after 5 minutes (no driver found)
- System automatically refunds wallet payment
- Transaction is created with category 'refund'
- Booking status is set to 'cancelled' and payment status to 'refunded'

**Code Location:** Lines ~850-900

---

### 3. **Scheduled Job for Expired Bookings (24+ Hours)**
**File:** `jobs/refundExpiredBookings.js`

**What it does:**
- Runs every hour to find bookings stuck in 'pending' or 'accepted' for >24 hours
- Automatically refunds wallet payments
- Cancels the booking with system reason
- Creates refund transaction

**How to monitor:**
- Check console logs for "🔍 [REFUND JOB]" messages
- Review Transaction model for refunds with category 'refund'

**Scheduled in:** `app.js` (runs every 60 minutes)

---

### 4. **Manual Admin Refund Endpoint**
**Endpoint:** `POST /api/v1/bookings/admin/refund`

**Request Body:**
```json
{
  "bookingId": "675c123456789abcdef",
  "reason": "Customer complaint - order stuck",
  "adminId": "admin_12345"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Refund processed successfully",
  "refund": {
    "bookingId": "675c123456789abcdef",
    "customerId": "CUST001",
    "customerName": "John Doe",
    "amount": 250,
    "previousBalance": 500,
    "newBalance": 750,
    "transactionId": "675c987654321fedcba",
    "reason": "Customer complaint - order stuck",
    "processedBy": "admin_12345",
    "processedAt": "2025-12-17T10:30:00.000Z"
  }
}
```

**Validations:**
- Checks if booking exists
- Ensures payment method is 'wallet'
- Prevents double refunds
- Verifies wallet was actually deducted

---

### 5. **Payment Failure Handler**
**Endpoint:** `POST /api/v1/bookings/payment/failed`

**Request Body:**
```json
{
  "bookingId": "675c123456789abcdef",
  "reason": "Gateway timeout"
}
```

**What it does:**
- Marks payment as failed
- Refunds wallet if amount was deducted
- Cancels booking automatically
- Creates failure transaction record

**Use cases:**
- Payment gateway failures
- Network issues during payment
- System errors

---

### 6. **Updated Booking Cancellation**
**File:** `controllers/bookingController.js` (cancelBooking function)

**What changed:**
- Now checks for `walletDeductedAtCreation` flag
- Only refunds if wallet was actually deducted
- Includes opening/closing balance in transaction
- Prevents refunds for non-deducted payments

---

### 7. **Booking Schema Update**
**File:** `models/Booking.js`

**New field:**
```javascript
walletDeductedAtCreation: {
  type: Boolean,
  default: false
}
```

This tracks whether wallet was deducted when booking was created, preventing double deductions and ensuring proper refund logic.

---

## 📊 Transaction Categories

All wallet refunds create transactions with:
- **Type:** `credit`
- **Category:** `refund`
- **Status:** `completed`

**Refund descriptions include:**
1. "Auto-refund: No driver found (timeout)" - 5-minute timeout
2. "Auto-refund: Booking expired (pending for >24hrs)" - Scheduled job
3. "Refund for cancelled booking #XXX" - Manual cancellation
4. "Admin Refund: [reason]" - Admin manual refund
5. "Auto-refund: Payment failed" - Payment failure

---

## 🔍 How to Test

### Test 1: Insufficient Balance
```bash
# Create booking with wallet payment
POST /api/v1/bookings/create
{
  "userId": "CUST001",
  "payFrom": "wallet",
  "price": 500,
  # Customer wallet has only ₹100
}

# Expected: 400 error with "INSUFFICIENT_WALLET_BALANCE"
```

### Test 2: 5-Minute Timeout
```bash
# Create booking with wallet payment
POST /api/v1/bookings/create
{
  "userId": "CUST001",
  "payFrom": "wallet",
  "price": 250
}

# Wait 5 minutes (no driver accepts)
# Check booking status - should be 'cancelled'
# Check wallet balance - should be refunded (+250)
# Check transactions - should have refund transaction
```

### Test 3: Manual Cancellation
```bash
# Create and accept booking
# Cancel before pickup
POST /api/v1/bookings/cancel-booking
{
  "bookingId": "675c123...",
  "userId": "CUST001",
  "reason": "Changed mind"
}

# Expected: Wallet refunded immediately
```

### Test 4: Admin Refund
```bash
POST /api/v1/bookings/admin/refund
{
  "bookingId": "675c123...",
  "reason": "System error - stuck booking",
  "adminId": "admin_001"
}

# Expected: Success response with refund details
```

### Test 5: 24-Hour Expired Booking
```bash
# Create booking and manually set createdAt to 25 hours ago
# Wait for hourly job to run (or trigger manually)
# Check booking - should be cancelled
# Check wallet - should be refunded
```

---

## 🚨 Important Notes

### Double Deduction Prevention
The system now prevents double deduction by:
1. Setting `walletDeductedAtCreation = true` when deducting at creation
2. Checking this flag in `completeBooking` before attempting deduction
3. Logging when deduction is skipped

### Completion Logic Update
```javascript
// In completeBooking function
if (isWalletPayment && booking.userId && !booking.walletDeductedAtCreation) {
  // Only deduct if NOT already deducted at creation
  // This is a backup for old bookings
}
```

### Monitoring Refunds
Check transactions with:
```javascript
db.transactions.find({
  type: 'credit',
  category: 'refund',
  createdAt: { $gte: new Date('2025-12-17') }
})
```

---

## 📱 Customer App Updates Needed

### BillingPayment.js
Add insufficient balance check:
```javascript
// Before creating booking
const walletBalance = await getWalletBalance(token);
if (paymentMethod === 'wallet' && walletBalance < totalPrice) {
  Alert.alert('Insufficient Balance', 
    `Your wallet balance is ₹${walletBalance}. Please top up or use another payment method.`);
  return;
}
```

### WalletScreen.js
Show refund transactions clearly:
```javascript
// Mark refund transactions with special icon
{transaction.category === 'refund' && (
  <Icon name="refresh" color="green" />
)}
```

---

## 🛠️ Scheduled Jobs

### Setup in app.js
```javascript
// Auto-refund job runs every hour
setInterval(async () => {
  await refundExpiredBookings();
}, 60 * 60 * 1000);

// Initial run after 30 seconds
setTimeout(async () => {
  await refundExpiredBookings();
}, 30 * 1000);
```

### Manual Trigger (for testing)
```javascript
// In Node.js console or test script
const refundExpiredBookings = require('./jobs/refundExpiredBookings');
await refundExpiredBookings();
```

---

## 📈 Database Migration

No migration needed! The new field `walletDeductedAtCreation` has a default value of `false`, so existing bookings will work correctly.

**For old bookings:**
- If they have `paymentStatus = 'completed'` and `paymentMethod = 'wallet'`, they likely had wallet deducted at completion
- These can be manually updated if needed, but the system handles them gracefully

---

## 🎓 Best Practices

1. **Always check wallet balance** before creating booking
2. **Monitor refund transactions** daily
3. **Review expired bookings** weekly
4. **Keep admin logs** of manual refunds
5. **Send notifications** to customers when refunds are processed (TODO)

---

## 🐛 Troubleshooting

### Booking created but wallet not deducted
- Check if `walletDeductedAtCreation = false`
- Check error logs during booking creation
- Manually refund using admin endpoint

### Double refund
- Check transaction history for duplicate refund entries
- System prevents this with `paymentStatus === 'refunded'` check
- Contact admin if double refund occurred

### Refund not processed
- Check if `paymentMethod === 'wallet'`
- Check if `walletDeductedAtCreation === true`
- Check scheduled job logs
- Use admin refund endpoint manually

---

## 📞 Support

For issues or questions:
1. Check console logs for error messages
2. Review transaction records
3. Use admin refund endpoint as fallback
4. Contact development team with booking ID

---

## ✅ Testing Checklist

- [ ] Wallet deducted at booking creation
- [ ] Insufficient balance prevents booking
- [ ] 5-minute timeout triggers refund
- [ ] 24-hour expiry triggers refund
- [ ] Manual cancellation refunds wallet
- [ ] Admin refund endpoint works
- [ ] Payment failure handler works
- [ ] Double deduction prevented
- [ ] Transactions created correctly
- [ ] Customer notifications sent (TODO)

---

## 🔄 Version History

**Version 1.0** - December 17, 2025
- Initial implementation
- Wallet deduction at creation
- Auto-refund mechanisms
- Admin endpoints
- Scheduled jobs

---

**End of Documentation**
