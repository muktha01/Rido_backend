#!/bin/bash

# Test Customer Push Notifications
# Make sure to replace the phone number and push token with real values

BASE_URL="http://localhost:3001"

echo "🧪 Testing Customer Push Notification System"
echo "=============================================="
echo ""

# Step 1: Update customer push token
echo "📲 Step 1: Updating customer push token..."
echo "-------------------------------------------"
curl -X POST "$BASE_URL/api/v1/update-push-token" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "8340866868",
    "expoPushToken": "ExponentPushToken[TEST_CUSTOMER_PUSH_TOKEN_12345]"
  }'
echo -e "\n"

# Note: To test actual push notifications, you need:
# 1. A real customer with a valid Expo push token
# 2. A real booking
# 3. Trigger one of these actions:
#    - Rider accepts booking (assignOrder)
#    - Rider reaches pickup (updateBookingStep with step=1)
#    - Ride completed (completeBooking)

echo ""
echo "✅ Test script complete!"
echo ""
echo "📝 To test actual notifications:"
echo "1. Get a real Expo push token from customer app (check app logs after login)"
echo "2. Update a customer's push token using the endpoint above"
echo "3. Create a booking for that customer"
echo "4. Have a rider accept the booking → Customer gets 'Rider Accepted' notification"
echo "5. Rider updates booking step to 1 → Customer gets 'Rider Arrived' notification"
echo "6. Complete the booking → Customer gets 'Ride Completed' notification"
echo ""
echo "🔍 Check backend logs for:"
echo "   📲 Sending rider accepted notification to customer: PHONE"
echo "   ✅ Rider accepted notification sent to customer"
