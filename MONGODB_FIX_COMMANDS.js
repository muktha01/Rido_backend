// MongoDB Fix Script - Run this in MongoDB Compass or mongosh
// Database: Ridodrop
// This fixes the vehicle type naming mismatch

// 1. Fix "2W-Bikes " (with trailing space) -> "2W-Bike" in DynamicPricing
db.dynamicpricings.updateOne(
  { vehicleType: "2W-Bikes " },
  { 
    $set: { 
      vehicleType: "2W-Bike",
      subType: "Bike",
      displayName: "2-Wheeler (Bike)"
    } 
  }
);

// 2. Verify the fix
db.dynamicpricings.find(
  { category: "2W", isActive: true },
  { vehicleType: 1, subType: 1, displayName: 1, _id: 0 }
).pretty();

// Expected output:
// { "vehicleType" : "2W-Bike", "subType" : "Bike", "displayName" : "2-Wheeler (Bike)" }
// { "vehicleType" : "2W-Scooter", "subType" : "Scooter", "displayName" : "2-Wheeler (Scooter)" }

// 3. Check riders to ensure they match
db.raiderschemas.find(
  { vehicleSubType: { $exists: true } },
  { phone: 1, vehicleType: 1, vehicleSubType: 1, _id: 0 }
).pretty();

// Expected output should show:
// - Bike rider with vehicleSubType: "2W-Bike"
// - Scooter riders with vehicleSubType: "2W-Scooter"
