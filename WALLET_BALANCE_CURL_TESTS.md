# Wallet Balance Enforcement - Manual CURL Testing

## Setup
```bash
export BASE_URL="http://localhost:3000/api/v1"
export PHONE="9876543210"  # Replace with test rider phone
export RIDER_ID="675d1234567890abcdef1234"  # Replace with actual rider ID
```

---

## Test 1: Get Rider Data & Check Current Balance

```bash
curl -X GET "$BASE_URL/riders/phone/$PHONE" | jq '{
  _id,
  phone,
  walletBalance,
  negativeBalanceGrace: {
    graceOrdersUsed,
    firstNegativeDate,
    isBlockedForNegativeBalance
  }
}'
```

**Expected Response:**
```json
{
  "_id": "675d1234567890abcdef1234",
  "phone": "9876543210",
  "walletBalance": 150,
  "negativeBalanceGrace": {
    "graceOrdersUsed": 0,
    "firstNegativeDate": null,
    "isBlockedForNegativeBalance": false
  }
}
```

---

## Test 2: Try Going Online (Positive Balance)

```bash
curl -X POST "$BASE_URL/riders/update-online-status" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "'"$PHONE"'",
    "isOnline": true,
    "latitude": 12.9716,
    "longitude": 77.5946
  }' | jq
```

**Expected Response (Success):**
```json
{
  "success": true,
  "message": "Rider status updated successfully",
  "data": {
    "isOnline": true,
    "walletBalance": 150
  }
}
```

---

## Test 3: Deduct Wallet Balance (Simulate Platform Fee)

### Option A: Using Add Money endpoint (negative amount)
```bash
curl -X POST "$BASE_URL/rider-wallet/add-money" \
  -H "Content-Type: application/json" \
  -d '{
    "riderId": "'"$RIDER_ID"'",
    "amount": -80
  }' | jq
```

### Option B: Complete a cash booking (realistic scenario)
This happens automatically when a cash booking completes.
The platform fee is deducted in `bookingController.js` at line ~3002.

---

## Test 4: Check Balance After Deduction (Negative Balance)

```bash
curl -X GET "$BASE_URL/riders/phone/$PHONE" | jq '{
  walletBalance,
  negativeBalanceGrace
}'
```

**Expected Response (After -₹80 deduction from ₹50):**
```json
{
  "walletBalance": -30,
  "negativeBalanceGrace": {
    "graceOrdersUsed": 1,
    "firstNegativeDate": "2025-12-19T10:30:00.000Z",
    "isBlockedForNegativeBalance": true
  }
}
```

---

## Test 5: Try Going Online (Negative Balance, No Grace)

```bash
curl -X POST "$BASE_URL/riders/update-online-status" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "'"$PHONE"'",
    "isOnline": true,
    "latitude": 12.9716,
    "longitude": 77.5946
  }' | jq
```

**Expected Response (Blocked - Grace Orders = 0):**
```json
{
  "success": false,
  "message": "Wallet blocked. Add minimum ₹100 to go online",
  "walletBalance": -30,
  "minimumRecharge": 100,
  "blockReason": "negative_balance_grace_exceeded"
}
```

**Expected Response (Allowed - Grace Available):**
```json
{
  "success": true,
  "message": "Rider status updated successfully",
  "data": {
    "isOnline": true,
    "walletBalance": -30
  }
}
```

---

## Test 6: Try Going Online (After Grace Used)

After completing one more order while negative:

```bash
curl -X POST "$BASE_URL/riders/update-online-status" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "'"$PHONE"'",
    "isOnline": true,
    "latitude": 12.9716,
    "longitude": 77.5946
  }' | jq
```

**Expected Response (Blocked):**
```json
{
  "success": false,
  "message": "Wallet balance negative. Add minimum ₹100 to continue",
  "walletBalance": -90,
  "minimumRecharge": 100,
  "blockReason": "negative_balance_after_grace"
}
```

---

## Test 7: Recharge Wallet (≥₹100)

```bash
curl -X POST "$BASE_URL/rider-wallet/add-money" \
  -H "Content-Type: application/json" \
  -d '{
    "riderId": "'"$RIDER_ID"'",
    "amount": 200
  }' | jq
```

**Expected Response:**
```json
{
  "balance": 110,
  "transaction": {
    "_id": "675d9876543210fedcba9876",
    "userId": "675d1234567890abcdef1234",
    "type": "credit",
    "amount": 200,
    "category": "recharge",
    "description": "Wallet top-up",
    "openingBalance": -90,
    "closingBalance": 110
  }
}
```

---

## Test 8: Verify Grace Period Reset

```bash
curl -X GET "$BASE_URL/riders/phone/$PHONE" | jq '{
  walletBalance,
  negativeBalanceGrace
}'
```

**Expected Response (After ≥₹100 recharge):**
```json
{
  "walletBalance": 110,
  "negativeBalanceGrace": {
    "graceOrdersUsed": 0,
    "firstNegativeDate": null,
    "isBlockedForNegativeBalance": false
  }
}
```

---

## Test 9: Try Going Online After Recharge

```bash
curl -X POST "$BASE_URL/riders/update-online-status" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "'"$PHONE"'",
    "isOnline": true,
    "latitude": 12.9716,
    "longitude": 77.5946
  }' | jq
```

**Expected Response (Success):**
```json
{
  "success": true,
  "message": "Rider status updated successfully",
  "data": {
    "isOnline": true,
    "walletBalance": 110
  }
}
```

---

## Test 10: Insufficient Recharge (< ₹100)

Start with balance = -₹90, recharge ₹80:

```bash
curl -X POST "$BASE_URL/rider-wallet/add-money" \
  -H "Content-Type: application/json" \
  -d '{
    "riderId": "'"$RIDER_ID"'",
    "amount": 80
  }' | jq
```

**Check Grace After Recharge:**
```bash
curl -X GET "$BASE_URL/riders/phone/$PHONE" | jq '.negativeBalanceGrace'
```

**Expected:**
```json
{
  "graceOrdersUsed": 1,
  "firstNegativeDate": "2025-12-19T10:30:00.000Z",
  "isBlockedForNegativeBalance": true
}
```

**Explanation:** Balance is now -₹10, still < ₹100, so grace is NOT reset.

---

## Test 11: Go Offline (Always Allowed)

```bash
curl -X POST "$BASE_URL/riders/update-online-status" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "'"$PHONE"'",
    "isOnline": false
  }' | jq
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Rider status updated successfully",
  "data": {
    "isOnline": false
  }
}
```

**Note:** Going offline is ALWAYS allowed, regardless of wallet balance.

---

## Quick Test Sequence

### Scenario: Test Full Flow (Positive → Negative → Blocked → Recharged)

```bash
# 1. Check initial state
curl -s -X GET "$BASE_URL/riders/phone/$PHONE" | jq '.walletBalance, .negativeBalanceGrace'

# 2. Go online (should work)
curl -s -X POST "$BASE_URL/riders/update-online-status" \
  -H "Content-Type: application/json" \
  -d '{"phone":"'"$PHONE"'","isOnline":true,"latitude":12.9716,"longitude":77.5946}' | jq '.success'

# 3. Deduct ₹150 (simulate platform fees)
curl -s -X POST "$BASE_URL/rider-wallet/add-money" \
  -H "Content-Type: application/json" \
  -d '{"riderId":"'"$RIDER_ID"'","amount":-150}' | jq '.balance'

# 4. Check balance after deduction
curl -s -X GET "$BASE_URL/riders/phone/$PHONE" | jq '.walletBalance, .negativeBalanceGrace'

# 5. Try going online again (should be blocked)
curl -s -X POST "$BASE_URL/riders/update-online-status" \
  -H "Content-Type: application/json" \
  -d '{"phone":"'"$PHONE"'","isOnline":true,"latitude":12.9716,"longitude":77.5946}' | jq '.success, .message, .blockReason'

# 6. Recharge ₹200
curl -s -X POST "$BASE_URL/rider-wallet/add-money" \
  -H "Content-Type: application/json" \
  -d '{"riderId":"'"$RIDER_ID"'","amount":200}' | jq '.balance'

# 7. Verify grace reset
curl -s -X GET "$BASE_URL/riders/phone/$PHONE" | jq '.walletBalance, .negativeBalanceGrace'

# 8. Try going online (should work now)
curl -s -X POST "$BASE_URL/riders/update-online-status" \
  -H "Content-Type: application/json" \
  -d '{"phone":"'"$PHONE"'","isOnline":true,"latitude":12.9716,"longitude":77.5946}' | jq '.success'
```

---

## Error Scenarios

### Error 1: Document Verification Pending
```bash
curl -X POST "$BASE_URL/riders/update-online-status" \
  -H "Content-Type: application/json" \
  -d '{"phone":"'"$PHONE"'","isOnline":true}' | jq
```

**Response:**
```json
{
  "success": false,
  "message": "Cannot go online: Document verification pending",
  "pendingDocuments": ["drivingLicenseFront", "panCard"],
  "documentStatus": "Pending"
}
```

### Error 2: Wallet Blocked
```json
{
  "success": false,
  "message": "Wallet blocked. Add minimum ₹100 to go online",
  "walletBalance": -45,
  "minimumRecharge": 100,
  "blockReason": "negative_balance_grace_exceeded"
}
```

---

## Monitoring Commands

### Check All Riders with Negative Balance
```bash
# This requires MongoDB access or custom endpoint
curl -X GET "$BASE_URL/rider-wallet/negative-balance-riders" | jq
```

### Get Wallet Stats
```bash
curl -X GET "$BASE_URL/rider-wallet/stats/$RIDER_ID" | jq
```

### View Transaction History
```bash
curl -X GET "$BASE_URL/rider-wallet/transactions/$RIDER_ID?limit=10" | jq
```

---

## Database Direct Queries (MongoDB Shell)

```javascript
// Find riders with negative balance
db.riders.find({
  walletBalance: { $lt: 0 }
}).pretty()

// Find blocked riders
db.riders.find({
  "negativeBalanceGrace.isBlockedForNegativeBalance": true
}).pretty()

// Find riders using grace period
db.riders.find({
  walletBalance: { $lt: 0 },
  "negativeBalanceGrace.graceOrdersUsed": 0
}).pretty()

// Reset grace for specific rider (admin override)
db.riders.updateOne(
  { phone: "9876543210" },
  {
    $set: {
      "negativeBalanceGrace.graceOrdersUsed": 0,
      "negativeBalanceGrace.firstNegativeDate": null,
      "negativeBalanceGrace.isBlockedForNegativeBalance": false
    }
  }
)
```

---

## Tips for Testing

1. **Use jq for pretty output:** `| jq` at the end of curl commands
2. **Save rider ID:** Export it after first API call
3. **Check logs:** `tail -f /path/to/backend/logs/app.log`
4. **Use Postman:** Import these as collection for easier testing
5. **Test with real bookings:** Create actual bookings to test platform fee deduction

---

## Running the Automated Test Script

```bash
cd /Users/muktha/workspace/BigWelt/ridoo/Ridodrop-Backend

# Make executable
chmod +x test-wallet-balance-enforcement.sh

# Run tests (update PHONE variable in script first)
./test-wallet-balance-enforcement.sh
```

---

## Expected Console Logs (Backend)

When going online with negative balance:
```
💰 Wallet Check for 9876543210: { balance: -30, graceUsed: 0, blocked: false }
⚠️ Allowing online with negative balance (grace period active)
✅ Wallet balance check passed
```

When blocked:
```
💰 Wallet Check for 9876543210: { balance: -90, graceUsed: 1, blocked: true }
🚫 Cannot go online - Wallet blocked
```

After recharge:
```
💰 Wallet recharged to ₹110 - Resetting grace period
✅ Wallet grace period reset - Rider unblocked
```
