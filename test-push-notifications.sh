#!/bin/bash

# 🧪 Push Notification Test Script
# This script helps you test if push notifications are working

echo "🧪 Push Notification Test Suite"
echo "================================"
echo ""

# Configuration
BASE_URL="http://localhost:3001" # Change to your backend URL
# BASE_URL="https://ridodrop-backend-24-10-2025.onrender.com"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test 1: Check if rider has expo push token
echo -e "${YELLOW}Test 1: Check Rider Push Token${NC}"
echo "Enter rider phone number:"
read PHONE_NUMBER

echo ""
echo "📞 Fetching rider data for: $PHONE_NUMBER"
RIDER_DATA=$(curl -s "${BASE_URL}/api/v1/riders/get/rider?number=${PHONE_NUMBER}")

echo "$RIDER_DATA" | jq '.'

# Extract expoPushToken
EXPO_TOKEN=$(echo "$RIDER_DATA" | jq -r '.rider.expoPushToken // .expoPushToken // empty')

if [ -z "$EXPO_TOKEN" ] || [ "$EXPO_TOKEN" == "null" ]; then
    echo -e "${RED}❌ No Expo Push Token found!${NC}"
    echo "The rider needs to go online in the app first to register for push notifications."
    echo ""
    echo "Steps to fix:"
    echo "1. Open rider app"
    echo "2. Tap 'GO ONLINE' button"
    echo "3. Check logs for: '✅ Push token obtained'"
    echo "4. Run this test again"
    exit 1
else
    echo -e "${GREEN}✅ Expo Push Token found!${NC}"
    echo "Token: $EXPO_TOKEN"
fi

echo ""
echo "================================"
echo ""

# Test 2: Send test push notification directly
echo -e "${YELLOW}Test 2: Send Test Push Notification${NC}"
echo "Do you want to send a test notification? (y/n)"
read SEND_TEST

if [ "$SEND_TEST" == "y" ]; then
    echo ""
    echo "📤 Sending test push notification..."
    
    # Create test notification payload
    TEST_PAYLOAD=$(cat <<EOF
{
  "to": "$EXPO_TOKEN",
  "sound": "default",
  "title": "🧪 Test Notification",
  "body": "This is a test push notification from curl!",
  "data": {
    "type": "test",
    "timestamp": "$(date +%s)"
  }
}
EOF
)

    echo "Payload:"
    echo "$TEST_PAYLOAD" | jq '.'
    
    # Send to Expo Push Notification Service directly
    RESPONSE=$(curl -s -X POST https://exp.host/--/api/v2/push/send \
        -H "Accept: application/json" \
        -H "Accept-encoding: gzip, deflate" \
        -H "Content-Type: application/json" \
        -d "$TEST_PAYLOAD")
    
    echo ""
    echo "Response:"
    echo "$RESPONSE" | jq '.'
    
    # Check if successful
    STATUS=$(echo "$RESPONSE" | jq -r '.data[0].status // empty')
    
    if [ "$STATUS" == "ok" ]; then
        echo -e "${GREEN}✅ Test notification sent successfully!${NC}"
        echo "Check your device for the notification."
    else
        echo -e "${RED}❌ Failed to send notification${NC}"
        ERROR=$(echo "$RESPONSE" | jq -r '.data[0].message // .errors[0].message // "Unknown error"')
        echo "Error: $ERROR"
    fi
fi

echo ""
echo "================================"
echo ""

# Test 3: Simulate new booking notification
echo -e "${YELLOW}Test 3: Simulate New Booking Notification${NC}"
echo "Do you want to simulate a new booking notification? (y/n)"
read SIMULATE_BOOKING

if [ "$SIMULATE_BOOKING" == "y" ]; then
    echo ""
    echo "🚗 Simulating new booking notification..."
    
    # Create booking-like notification
    BOOKING_PAYLOAD=$(cat <<EOF
{
  "to": "$EXPO_TOKEN",
  "sound": "default",
  "title": "🎉 New Booking Available!",
  "body": "2.5km away • ₹150",
  "data": {
    "type": "new_booking",
    "bookingId": "test_$(date +%s)",
    "distance": "2.5",
    "price": "150",
    "from": "Test Pickup Location",
    "to": "Test Drop Location",
    "vehicleType": "Bike"
  },
  "priority": "high",
  "channelId": "orders"
}
EOF
)

    echo "Payload:"
    echo "$BOOKING_PAYLOAD" | jq '.'
    
    BOOKING_RESPONSE=$(curl -s -X POST https://exp.host/--/api/v2/push/send \
        -H "Accept: application/json" \
        -H "Accept-encoding: gzip, deflate" \
        -H "Content-Type: application/json" \
        -d "$BOOKING_PAYLOAD")
    
    echo ""
    echo "Response:"
    echo "$BOOKING_RESPONSE" | jq '.'
    
    BOOKING_STATUS=$(echo "$BOOKING_RESPONSE" | jq -r '.data[0].status // empty')
    
    if [ "$BOOKING_STATUS" == "ok" ]; then
        echo -e "${GREEN}✅ Booking notification sent successfully!${NC}"
        echo ""
        echo "📱 Expected behavior:"
        echo "   - If app is in background: Notification appears in status bar"
        echo "   - Tap notification: App opens and shows order popup"
        echo "   - If app is in foreground: WebSocket handles it (no push notification)"
    else
        echo -e "${RED}❌ Failed to send booking notification${NC}"
        BOOKING_ERROR=$(echo "$BOOKING_RESPONSE" | jq -r '.data[0].message // .errors[0].message // "Unknown error"')
        echo "Error: $BOOKING_ERROR"
    fi
fi

echo ""
echo "================================"
echo ""

# Test 4: Check backend push notification functionality
echo -e "${YELLOW}Test 4: Test Backend Push Notification System${NC}"
echo "This will test your backend's push notification utility."
echo "Continue? (y/n)"
read TEST_BACKEND

if [ "$TEST_BACKEND" == "y" ]; then
    echo ""
    echo "📤 Creating test booking to trigger backend push notifications..."
    echo "⚠️  Note: This requires a real booking creation in your system"
    echo ""
    echo "To test backend notifications, you need to:"
    echo "1. Create a real booking from customer app"
    echo "2. Make sure rider is online but app is in background"
    echo "3. Backend will automatically send push notification"
    echo ""
    echo "Or you can test the backend push utility directly:"
    echo "1. Go to backend directory"
    echo "2. Create a test script: test-push-notification.js"
    echo "3. Run: node test-push-notification.js"
fi

echo ""
echo "================================"
echo -e "${GREEN}🎉 Test Complete!${NC}"
echo ""
echo "Summary:"
echo "--------"
echo "✅ Rider Phone: $PHONE_NUMBER"
echo "✅ Expo Token: ${EXPO_TOKEN:0:20}..."
echo ""
echo "Next Steps:"
echo "1. Make sure rider app is in BACKGROUND (not foreground)"
echo "2. Create a booking from customer app"
echo "3. Check if push notification appears"
echo "4. Tap notification to verify it opens order popup"
echo ""
