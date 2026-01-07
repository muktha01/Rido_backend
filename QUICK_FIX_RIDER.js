// Quick fix: Update rider's vehicleSubType to match their vehicleType
db.riders.updateOne(
  { phone: "8899889988" },
  { $set: { vehicleSubType: "2W-Bike" } }
)

// Verify the update
db.riders.findOne({ phone: "8899889988" }, { vehicleType: 1, vehicleSubType: 1, name: 1 })
