# Cloudflare R2 Storage Setup Guide

## Overview
The application now uses **Cloudflare R2** for all file storage instead of local uploads directory. This provides:
- ✅ Unlimited bandwidth (no egress fees)
- ✅ S3-compatible API
- ✅ Global CDN distribution
- ✅ Scalable cloud storage
- ✅ No local disk usage

## Setup Steps

### 1. Create Cloudflare R2 Bucket

1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Go to **R2 Object Storage**
3. Create a new bucket (e.g., `ridodrop`)
4. Note your Account ID from the URL

### 2. Generate R2 API Tokens

1. In R2 section, go to **Manage R2 API Tokens**
2. Click **Create API Token**
3. Give it a name: `ridodrop-backend`
4. Permissions: **Object Read & Write**
5. Select your bucket or all buckets
6. Click **Create API Token**
7. **IMPORTANT**: Save the Access Key ID and Secret Access Key immediately (shown only once)

### 3. Configure Public Access (Optional but Recommended)

1. Go to your bucket settings
2. Under **Public Access**, add a custom domain or use R2.dev subdomain
3. Enable public access for the bucket
4. Note the public URL (e.g., `https://pub-xxxxx.r2.dev` or your custom domain)

### 4. Update Environment Variables

Edit `.env` file and add your R2 credentials:

```env
# Cloudflare R2 Configuration
R2_ENDPOINT=https://<YOUR_ACCOUNT_ID>.r2.cloudflarestorage.com
R2_ACCESS_KEY_ID=your_access_key_id_here
R2_SECRET_ACCESS_KEY=your_secret_access_key_here
R2_BUCKET_NAME=ridodrop
R2_PUBLIC_URL=https://pub-xxxxx.r2.dev
```

**Replace:**
- `<YOUR_ACCOUNT_ID>`: Your Cloudflare Account ID
- `your_access_key_id_here`: R2 Access Key ID
- `your_secret_access_key_here`: R2 Secret Access Key  
- `pub-xxxxx.r2.dev`: Your R2 public URL or custom domain

### 5. Example Configuration

```env
R2_ENDPOINT=https://abc123def456.r2.cloudflarestorage.com
R2_ACCESS_KEY_ID=a1b2c3d4e5f6g7h8i9j0
R2_SECRET_ACCESS_KEY=x1y2z3a4b5c6d7e8f9g0h1i2j3k4l5m6n7o8p9q0
R2_BUCKET_NAME=ridodrop
R2_PUBLIC_URL=https://pub-1234567890abcdef.r2.dev
```

## How It Works

### File Upload Flow

1. **User uploads file** → Mobile app sends to backend
2. **Backend receives file** → Multer stores in memory (buffer)
3. **Upload to R2** → File is uploaded directly to Cloudflare R2
4. **Store URL in DB** → R2 public URL saved in MongoDB
5. **Return to user** → Success response with public URL

### Endpoints Using R2

#### 1. Rider Document Upload (Driver Registration)
```
POST /api/v1/riders/upload-rider-document
```
Uploads: Aadhaar, PAN, Selfie → R2 folder: `ridodrop/riders/{phone}/documents/`

#### 2. Vehicle Registration Update
```
PUT /api/v1/riders/update/rider
```
Uploads: Vehicle images, RC, Insurance, License → R2 folder: `ridodrop/riders/{phone}/vehicle/`

### File Structure in R2

```
ridodrop/
├── riders/
│   ├── 9876543210/
│   │   ├── documents/
│   │   │   ├── 1234567890-abc123.jpg (Aadhaar Front)
│   │   │   ├── 1234567891-def456.jpg (Aadhaar Back)
│   │   │   ├── 1234567892-ghi789.jpg (PAN Card)
│   │   │   └── 1234567893-jkl012.jpg (Selfie)
│   │   └── vehicle/
│   │       ├── 1234567894-mno345.jpg (Vehicle Front)
│   │       ├── 1234567895-pqr678.jpg (Vehicle Back)
│   │       ├── 1234567896-stu901.jpg (RC Front)
│   │       ├── 1234567897-vwx234.jpg (RC Back)
│   │       ├── 1234567898-yza567.jpg (Insurance)
│   │       ├── 1234567899-bcd890.jpg (License Front)
│   │       └── 1234567900-efg123.jpg (License Back)
│   └── 9123456789/
│       └── ...
```

## Database Storage

All R2 URLs are stored in MongoDB:

```javascript
{
  phone: "9876543210",
  name: "John Doe",
  vehicleType: "Two Wheeler",
  vehicleregisterNumber: "KA01AB1234",
  images: {
    // Driver documents
    profilePhoto: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/documents/123-abc.jpg",
    FrontaadharCard: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/documents/124-def.jpg",
    BackaadharCard: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/documents/125-ghi.jpg",
    panCard: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/documents/126-jkl.jpg",
    
    // Vehicle documents
    vehicleimageFront: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/127-mno.jpg",
    vehicleimageBack: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/128-pqr.jpg",
    vehicleRcFront: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/129-stu.jpg",
    vehicleRcBack: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/130-vwx.jpg",
    vehicleInsurence: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/131-yza.jpg",
    drivingLicenseFront: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/132-bcd.jpg",
    drivingLicenseBack: "https://pub-xxx.r2.dev/ridodrop/riders/9876543210/vehicle/133-efg.jpg"
  }
}
```

## Benefits Over Local Storage

| Feature | Local Storage | Cloudflare R2 |
|---------|---------------|---------------|
| Storage | Limited by disk | Unlimited |
| Bandwidth | Server bandwidth | Free unlimited egress |
| Scalability | Manual scaling | Auto-scaling |
| CDN | Need separate CDN | Built-in global CDN |
| Backup | Manual | Automatic |
| Cost | Server costs | $0.015/GB/month storage |
| Reliability | Single point failure | 99.9% SLA |

## Testing

### Test Vehicle Registration with R2

```bash
curl -X PUT http://localhost:3001/api/v1/riders/update/rider \
  -F "phone=9876543210" \
  -F "vehicleregisterNumber=KA01AB1234" \
  -F "vehicleType=Two Wheeler" \
  -F "vehicleSubType=Bike" \
  -F "selectCity=Bangalore" \
  -F "fueltype=Petrol" \
  -F "vehicleimageFront=@/path/to/vehicle_front.jpg" \
  -F "vehicleRcFront=@/path/to/rc_front.jpg"
```

### Expected Response

```json
{
  "success": true,
  "message": "Rider vehicle details and documents updated successfully",
  "vehicleDetails": {
    "vehicleType": "Two Wheeler",
    "vehicleSubType": "Bike",
    "vehicleregisterNumber": "KA01AB1234",
    "selectCity": "Bangalore",
    "fueltype": "Petrol"
  },
  "documentsUploaded": [
    "vehicleimageFront",
    "vehicleRcFront"
  ]
}
```

## Troubleshooting

### Error: "Invalid credentials"
- Double-check R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY in `.env`
- Ensure API token has read/write permissions

### Error: "Bucket not found"
- Verify R2_BUCKET_NAME matches your bucket name exactly
- Check bucket exists in your Cloudflare account

### Error: "Endpoint not found"
- Verify R2_ENDPOINT has correct Account ID
- Format: `https://<account_id>.r2.cloudflarestorage.com`

### Files upload but can't access publicly
- Enable public access in bucket settings
- Verify R2_PUBLIC_URL is correctly configured
- Check custom domain DNS settings if using custom domain

## Migration from Local Uploads

If you have existing files in `uploads/` directory:

1. Existing URLs in database will continue to work
2. New uploads automatically go to R2
3. Optional: Migrate old files using provided migration script
4. Old files can be safely deleted after migration

## Cost Estimation

### Cloudflare R2 Pricing
- Storage: $0.015 per GB/month
- Class A Operations (PUT, COPY): $4.50 per million
- Class B Operations (GET, HEAD): Free
- Egress: **FREE** (unlimited bandwidth)

### Example: 10,000 riders
- 10,000 riders × 10 documents × 500KB = 50GB
- Storage cost: 50GB × $0.015 = **$0.75/month**
- Upload operations: 100,000 × $4.50/1M = **$0.45/month**
- **Total: ~$1.20/month**

Compare to S3: ~$15/month with bandwidth costs!

## Support

For R2 configuration issues:
- [Cloudflare R2 Documentation](https://developers.cloudflare.com/r2/)
- [R2 API Reference](https://developers.cloudflare.com/r2/api/)
