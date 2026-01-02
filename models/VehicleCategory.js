const mongoose = require('mongoose');

const vehicleCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 20,
      index: true
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50
    },
    description: {
      type: String,
      trim: true,
      maxlength: 200,
      default: ''
    },
    icon: {
      type: String,
      trim: true,
      default: 'default-vehicle.png'
    },
    
    // Default settings for new vehicle types in this category
    defaults: {
      platformFee: {
        type: Number,
        min: 0,
        max: 50,
        default: 10
      },
      baseFare: {
        type: Number,
        min: 10,
        max: 500,
        default: 50
      },
      capacity: {
        type: Number,
        min: 1,
        max: 5000,
        default: 50
      },
      waitingChargePerMinute: {
        type: Number,
        min: 0,
        max: 20,
        default: 4
      },
      freeWaitingMinutes: {
        type: Number,
        min: 0,
        max: 30,
        default: 7
      }
    },
    
    // Business rules
    businessRules: {
      minDistanceKm: {
        type: Number,
        min: 0,
        default: 0
      },
      maxDistanceKm: {
        type: Number,
        min: 1,
        default: 100
      },
      operationalHours: {
        start: { type: String, default: '00:00' },
        end: { type: String, default: '23:59' }
      },
      isIntercity: {
        type: Boolean,
        default: false
      }
    },
    
    // Status and ordering
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },
    sortOrder: {
      type: Number,
      default: 0,
      index: true
    },
    
    // Metadata
    vehicleTypeCount: {
      type: Number,
      default: 0
    },
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin'
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500
    }
  },
  {
    timestamps: true
  }
);

// Indexes for efficient queries
vehicleCategorySchema.index({ isActive: 1, sortOrder: 1 });
vehicleCategorySchema.index({ name: 1, isActive: 1 });

// Virtual for getting active vehicle types in this category
vehicleCategorySchema.virtual('activeVehicleTypes', {
  ref: 'DynamicPricing',
  localField: 'name',
  foreignField: 'category',
  match: { isActive: true }
});

// Pre-save middleware to update vehicle type count
vehicleCategorySchema.pre('save', async function(next) {
  if (this.isModified('isActive') || this.isNew) {
    const DynamicPricing = mongoose.model('DynamicPricing');
    this.vehicleTypeCount = await DynamicPricing.countDocuments({ 
      category: this.name, 
      isActive: true 
    });
  }
  next();
});

// Instance methods
vehicleCategorySchema.methods.updateVehicleTypeCount = async function() {
  const DynamicPricing = mongoose.model('DynamicPricing');
  this.vehicleTypeCount = await DynamicPricing.countDocuments({ 
    category: this.name, 
    isActive: true 
  });
  return this.save();
};

// Static methods
vehicleCategorySchema.statics.getActiveCategories = function() {
  return this.find({ isActive: true }).sort({ sortOrder: 1, name: 1 });
};

vehicleCategorySchema.statics.getCategoryWithTypes = async function(categoryName) {
  const DynamicPricing = mongoose.model('DynamicPricing');
  
  const category = await this.findOne({ name: categoryName, isActive: true });
  if (!category) return null;
  
  const vehicleTypes = await DynamicPricing.find({ 
    category: categoryName, 
    isActive: true 
  }).select('vehicleType subType displayName baseFare capacity').sort({ subType: 1 });
  
  return {
    ...category.toObject(),
    vehicleTypes
  };
};

const VehicleCategory = mongoose.model('VehicleCategory', vehicleCategorySchema);

module.exports = VehicleCategory;