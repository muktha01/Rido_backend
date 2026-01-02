#!/bin/bash

# Fix Vehicle Naming Script - Direct MongoDB Update via API
# This fixes the "2W-Bikes " -> "2W-Bike" mismatch

echo "🔧 Fixing Vehicle Type Naming Mismatch"
echo "========================================="
echo ""

# Step 1: Get the current vehicle types
echo "📋 STEP 1: Current 2W vehicle types from API:"
curl -s "http://localhost:3001/api/v1/dynamic-pricing/booking/vehicle-types" | jq '.data."2W"'
echo ""

# Step 2: Update DynamicPricing via MongoDB directly
echo "🔧 STEP 2: You need to update the database directly"
echo ""
echo "Run this MongoDB command (in mongosh or Compass):"
echo "----------------------------------------------------"
echo 'use Ridodrop'
echo ''
echo 'db.dynamicpricings.updateOne('
echo '  { vehicleType: "2W-Bikes " },'
echo '  { $set: { '
echo '      vehicleType: "2W-Bike",'
echo '      subType: "Bike",'
echo '      displayName: "2-Wheeler (Bike)"'
echo '  }}'
echo ');'
echo ""
echo "----------------------------------------------------"
echo ""

# Step 3: Verification instructions
echo "✅ STEP 3: After running the MongoDB command, verify:"
echo ""
echo "Run this command to check:"
curl -s "http://localhost:3001/api/v1/dynamic-pricing/booking/vehicle-types" | jq '.data."2W"[] | select(.id | contains("Bike"))'
echo ""
echo ""
echo "Expected result:"
echo '  "id": "2W-Bike"   <-- Should be "2W-Bike" (no trailing space, no "s")'
echo ""
echo "========================================="
echo "🎯 ALTERNATIVE: Use MongoDB Compass"
echo "========================================="
echo ""
echo "1. Connect to: mongodb+srv://muktharsayyad9945:...@ridoo.0ugih.mongodb.net/Ridodrop"
echo "2. Go to Collection: dynamicpricings"
echo "3. Find document with: { \"vehicleType\": \"2W-Bikes \" }"
echo "4. Edit and change:"
echo "   - vehicleType: \"2W-Bikes \" -> \"2W-Bike\""
echo "   - subType: \"Bikes \" -> \"Bike\""
echo "   - displayName: \"Bikes \" -> \"2-Wheeler (Bike)\""
echo "5. Save"
echo ""
echo "========================================="
