#!/bin/bash

echo "🧪 cURL Push Notification Test"
echo "================================"
echo ""
echo "This tests if push notifications work using cURL"
echo ""

# Test with Expo's test token (won't deliver but validates the flow)
EXPO_TEST_TOKEN="ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]"

echo "📤 Sending test notification to Expo..."
echo ""

curl -X POST https://exp.host/--/api/v2/push/send \
  -H "Accept: application/json" \
  -H "Accept-encoding: gzip, deflate" \
  -H "Content-Type: application/json" \
  -d "{
    \"to\": \"$EXPO_TEST_TOKEN\",
    \"sound\": \"default\",
    \"title\": \"🎉 New Booking Available!\",
    \"body\": \"2.5km away • ₹150\",
    \"data\": {
      \"type\": \"new_booking\",
      \"bookingId\": \"test_$(date +%s)\",
      \"distance\": \"2.5\",
      \"price\": \"150\",
      \"from\": \"Test Pickup\",
      \"to\": \"Test Drop\",
      \"vehicleType\": \"Bike\"
    },
    \"priority\": \"high\"
  }" | jq '.'

echo ""
echo ""
echo "✅ Test Complete!"
echo ""
echo "Expected result:"
echo "  - DeviceNotRegistered error (because test token)"
echo "  - But this proves the API call works!"
echo ""
echo "For REAL test:"
echo "  1. Build new app: eas build --profile development --platform android"
echo "  2. Install on physical device"
echo "  3. Go online in app"
echo "  4. Get real token from backend"
echo "  5. Use real token in this curl command"
