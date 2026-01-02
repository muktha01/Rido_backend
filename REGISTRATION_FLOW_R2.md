# Rider Registration Flow with Cloudflare R2 Storage

## Complete Registration Flow

### Step 1: Mobile Number & OTP Verification
- User enters mobile number
- OTP sent and verified
- System checks if rider exists

### Step 2: Driver Registration (Personal Documents)
**Screen:** `DriverRegistrationScreen.js`

**Documents Required:**
- Aadhaar Card Front
- Aadhaar Card Back  
- PAN Card
- Selfie Photo

**Upload Flow:**
1. User selects/captures image in app
2. **Image immediately uploaded to R2** via:
   ```
   POST /api/v1/riders/upload-rider-document
   ```
3. Backend stores file in R2: `ridodrop/riders/{phone}/documents/`
4. Returns R2 public URL
5. App stores R2 URL in state
6. When user clicks Submit, **only R2 URLs are sent**:
   ```javascript
   {
     name: "John Doe",
     phone: "9876543210",
     aadhaarFrontUrl: "https://r2.../aadhaar_front.jpg",
     aadhaarBackUrl: "https://r2.../aadhaar_back.jpg",
     panCardUrl: "https://r2.../pan.jpg",
     selfieUrl: "https://r2.../selfie.jpg",
     usedReferralCode: "REF123" // optional
   }
   ```
7. Backend creates rider with R2 URLs:
   ```
   POST /api/v1/riders/create/rider
   ```

**✅ Result:** All personal documents stored in R2, URLs saved in MongoDB

---

### Step 3: Vehicle Registration
**Screen:** `VehicleRegistrationScreen.js`

**Documents Required:**
- Vehicle Front Photo
- Vehicle Back Photo
- RC (Registration Certificate) Front
- RC Back
- Insurance Document
- Driving License Front
- Driving License Back

**Upload Flow:**
1. User selects/captures images in app
2. **Images stored locally in app state** (not uploaded yet)
3. When user clicks Submit, **all images sent as multipart/form-data**:
   ```javascript
   FormData {
     phone: "9876543210",
     vehicleType: "Two Wheeler",
     vehicleSubType: "Bike",
     vehicleregisterNumber: "KA01AB1234",
     selectCity: "Bangalore",
     fueltype: "Petrol",
     vehicleimageFront: <image buffer>,
     vehicleimageBack: <image buffer>,
     vehicleRcFront: <image buffer>,
     vehicleRcBack: <image buffer>,
     vehicleInsurence: <image buffer>,
     drivingLicenseFront: <image buffer>,
     drivingLicenseBack: <image buffer>
   }
   ```
4. Backend receives files in memory (multer memory storage)
5. **Backend uploads each file to R2** sequentially
6. R2 stores in: `ridodrop/riders/{phone}/vehicle/`
7. Backend saves R2 URLs in MongoDB
8. Returns success with vehicle details

**✅ Result:** All vehicle documents stored in R2, URLs saved in MongoDB

---

## Data Storage Structure

### MongoDB Document
```javascript
{
  _id: ObjectId("..."),
  riderId: "RDR0001",
  name: "John Doe",
  phone: "9876543210",
  email: "john@example.com",
  
  // Vehicle Details
  vehicleType: "Two Wheeler",
  vehicleSubType: "Bike",
  vehicleregisterNumber: "KA01AB1234",
  selectCity: "Bangalore",
  fueltype: "Petrol",
  driverName: "John Doe",
  driverPhone: "9876543210",
  
  // All Document URLs (R2)
  images: {
    // Personal Documents (uploaded in Step 2)
    profilePhoto: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/documents/1234567890-abc.jpg",
    FrontaadharCard: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/documents/1234567891-def.jpg",
    BackaadharCard: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/documents/1234567892-ghi.jpg",
    panCard: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/documents/1234567893-jkl.jpg",
    
    // Vehicle Documents (uploaded in Step 3)
    vehicleimageFront: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/1234567894-mno.jpg",
    vehicleimageBack: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/1234567895-pqr.jpg",
    vehicleRcFront: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/1234567896-stu.jpg",
    vehicleRcBack: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/1234567897-vwx.jpg",
    vehicleInsurence: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/1234567898-yza.jpg",
    drivingLicenseFront: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/1234567899-bcd.jpg",
    drivingLicenseBack: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/1234567900-efg.jpg"
  },
  
  walletBalance: 0,
  status: "pending",
  documentStatus: "Pending",
  createdAt: ISODate("2025-12-16T07:00:00.000Z"),
  updatedAt: ISODate("2025-12-16T07:30:00.000Z")
}
```

### Cloudflare R2 Bucket Structure
```
ridodrop/
└── riders/
    └── 9876543210/
        ├── documents/          (Personal docs from Step 2)
        │   ├── 1234567890-abc123def.jpg    (Aadhaar Front)
        │   ├── 1234567891-def456ghi.jpg    (Aadhaar Back)
        │   ├── 1234567892-ghi789jkl.jpg    (PAN Card)
        │   └── 1234567893-jkl012mno.jpg    (Selfie)
        └── vehicle/            (Vehicle docs from Step 3)
            ├── 1234567894-mno345pqr.jpg    (Vehicle Front)
            ├── 1234567895-pqr678stu.jpg    (Vehicle Back)
            ├── 1234567896-stu901vwx.jpg    (RC Front)
            ├── 1234567897-vwx234yza.jpg    (RC Back)
            ├── 1234567898-yza567bcd.jpg    (Insurance)
            ├── 1234567899-bcd890efg.jpg    (License Front)
            └── 1234567900-efg123hij.jpg    (License Back)
```

---

## Key Implementation Details

### Backend Controllers Updated

#### 1. `uploadRiderDocument` (Step 2)
- ✅ Changed from Cloudinary to R2
- ✅ Uses memory storage (req.file.buffer)
- ✅ Uploads to `ridodrop/riders/{phone}/documents/`
- ✅ Returns R2 public URL
- ✅ No local file storage

#### 2. `createRider` (Step 2)
- ✅ Accepts R2 URLs from frontend
- ✅ Stores URLs directly in MongoDB
- ✅ No file processing needed (already in R2)

#### 3. `updateRider` (Step 3)
- ✅ Receives files as multipart/form-data
- ✅ Uses memory storage (req.files[field][0].buffer)
- ✅ Uploads each file to R2
- ✅ Stores R2 URLs in MongoDB
- ✅ No local file storage

### Configuration Files Updated

#### 1. `utils/multerConfig.js`
```javascript
// Uses memory storage - no local disk writes
const storage = multer.memoryStorage();
```

#### 2. `config/r2.js`
```javascript
// S3-compatible client for Cloudflare R2
const r2Client = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});
```

#### 3. `utils/r2Helper.js`
```javascript
// Upload function supporting both buffers and file paths
const uploadToR2 = async (source, folder, options = {})
```

---

## Environment Variables Required

```env
# Cloudflare R2 Configuration
R2_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com
R2_ACCESS_KEY_ID=your_access_key_id
R2_SECRET_ACCESS_KEY=your_secret_access_key
R2_BUCKET_NAME=ridodrop
R2_PUBLIC_URL=https://pub-xxxxx.r2.dev
```

---

## Testing Commands

### Test Driver Registration Document Upload
```bash
curl -X POST http://localhost:3001/api/v1/riders/upload-rider-document \
  -F "image=@/path/to/aadhaar_front.jpg" \
  -F "documentType=aadhaarFront" \
  -F "phone=9876543210"
```

**Expected Response:**
```json
{
  "success": true,
  "message": "aadhaarFront uploaded successfully",
  "imagePath": "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/documents/1234567890-abc.jpg",
  "imageData": {
    "url": "https://pub-xxx.r2.dev/...",
    "storage": "cloudflare-r2"
  }
}
```

### Test Vehicle Registration
```bash
curl -X PUT http://localhost:3001/api/v1/riders/update/rider \
  -F "phone=9876543210" \
  -F "vehicleType=Two Wheeler" \
  -F "vehicleregisterNumber=KA01AB1234" \
  -F "vehicleimageFront=@/path/to/vehicle_front.jpg" \
  -F "vehicleRcFront=@/path/to/rc_front.jpg"
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Rider vehicle details and documents updated successfully",
  "vehicleDetails": {
    "vehicleType": "Two Wheeler",
    "vehicleregisterNumber": "KA01AB1234"
  },
  "documentsUploaded": ["vehicleimageFront", "vehicleRcFront"]
}
```

---

## Frontend Requirements

### Driver Registration Screen
✅ **No changes needed** - Already uploads to backend endpoint
- Just needs R2 endpoint configured in backend
- Frontend receives R2 URLs automatically
- Stores and sends R2 URLs to createRider

### Vehicle Registration Screen  
✅ **No changes needed** - Already sends multipart form data
- Backend now handles R2 upload internally
- Frontend doesn't need to know about R2
- Same API contract maintained

---

## Migration Checklist

- [x] Install @aws-sdk/client-s3
- [x] Create R2 configuration files
- [x] Update multerConfig to memory storage
- [x] Update uploadRiderDocument controller
- [x] Update createRider controller
- [x] Update updateRider controller
- [ ] Add R2 credentials to .env
- [ ] Test driver registration flow
- [ ] Test vehicle registration flow
- [ ] Verify all images accessible via R2 URLs
- [ ] Monitor R2 usage and costs

---

## Benefits Summary

| Aspect | Before (Local + Cloudinary) | After (R2 Only) |
|--------|----------------------------|-----------------|
| **Storage Location** | Mixed (local + Cloudinary) | Cloudflare R2 only |
| **Upload Speed** | Variable | Optimized |
| **Bandwidth Cost** | Server egress fees | FREE (unlimited) |
| **Scalability** | Limited by disk | Unlimited |
| **CDN** | Extra service needed | Built-in global CDN |
| **Management** | Manual cleanup needed | Centralized |
| **Backup** | Manual | Automatic |
| **Cost** | Higher | $0.015/GB/month |

---

## Support

For implementation questions, refer to:
- `R2_SETUP_GUIDE.md` - Detailed R2 setup
- Backend logs - Real-time upload tracking
- R2 Dashboard - Storage monitoring
