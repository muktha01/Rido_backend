#!/bin/bash

# Create booking with split wallet payment via API

API_URL="http://192.168.1.55:3001/api/v1"

echo "🔍 Creating split payment booking via API..."
echo ""

# First, get customer token
echo "1. Getting customer details for 7095911484..."
CUSTOMER_RESPONSE=$(curl -s -X GET "${API_URL}/users/phone/7095911484")
CUSTOMER_ID=$(echo $CUSTOMER_RESPONSE | jq -r '.user._id // .user.customerId // ._id')
echo "   Customer ID: $CUSTOMER_ID"
echo ""

# Create booking with wallet payment
echo "2. Creating booking with split wallet payment..."
echo ""

BOOKING_DATA='{
  "userId": "'$CUSTOMER_ID'",
  "fromAddress": {
    "address": "Test Pickup - Split Payment, Bangalore",
    "latitude": 12.9716,
    "longitude": 77.5946,
    "receiverName": "Venkat",
    "receiverMobile": "7095911484"
  },
  "dropLocation": [{
    "address": "Test Drop - Split Payment, Bangalore",
    "Address": "Test Drop - Split Payment, Bangalore",
    "Address1": "Test Drop - Split Payment, Bangalore",
    "latitude": 12.9352,
    "longitude": 77.6245,
    "ReciversName": "Test Receiver",
    "ReciversMobileNum": "9999999999",
    "pincode": "560001"
  }],
  "vehicleType": "2W",
  "price": 100,
  "amountPay": 100,
  "payFrom": "wallet",
  "paymentMethod": "wallet",
  "goodsType": "Furniture",
  "distance": "5.2 km",
  "duration": "15 mins",
  "baseFare": "60",
  "additionalCharges": "40",
  "discount": "0",
  "quickFee": 0,
  "walletUsed": true,
  "walletAmount": 50,
  "partialWalletPayment": true,
  "remainingAmount": 50,
  "feeBreakdownData": {
    "platformFee": 8,
    "platformFeePercentage": 8,
    "gstAmount": 0,
    "riderEarnings": 92,
    "vehicleTypeUsed": "2W"
  }
}'

RESPONSE=$(curl -s -X POST "${API_URL}/bookings/create" \
  -H "Content-Type: application/json" \
  -d "$BOOKING_DATA")

echo "Response:"
echo $RESPONSE | jq '.'
echo ""

BOOKING_ID=$(echo $RESPONSE | jq -r '._id')

if [ "$BOOKING_ID" != "null" ] && [ -n "$BOOKING_ID" ]; then
  echo "✅ Booking created successfully!"
  echo "   Booking ID: $BOOKING_ID"
  echo ""
  echo "📱 Rider 8888277176 (Priya) should now see this booking"
  echo "   in the partner app's Available Orders screen"
else
  echo "❌ Booking creation failed"
  echo "   Error: $(echo $RESPONSE | jq -r '.message // .error')"
fi
