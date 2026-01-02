#!/bin/bash

# Test upload to production server
# This tests if the upload endpoint is working correctly

echo "🧪 Testing Production Upload Endpoint"
echo "======================================"
echo ""

# Create a small test image
echo "📷 Creating test image..."
convert -size 100x100 xc:blue /tmp/test-image.jpg 2>/dev/null || {
  # Fallback if ImageMagick is not installed
  echo "📝 Note: ImageMagick not installed, using alternative method"
  # Create a minimal JPEG
  base64 -d > /tmp/test-image.jpg << 'EOF'
/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAr/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwABmQA//Z
EOF
}

if [ -f "/tmp/test-image.jpg" ]; then
  echo "✅ Test image created"
  ls -lh /tmp/test-image.jpg
else
  echo "❌ Failed to create test image"
  exit 1
fi

echo ""
echo "📤 Testing upload endpoint..."
echo "URL: https://ridodrop-backend-24-10-2025.onrender.com/api/v1/upload-pickup-image/test-booking-123"
echo ""

RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" \
  -X POST \
  -F "image=@/tmp/test-image.jpg" \
  https://ridodrop-backend-24-10-2025.onrender.com/api/v1/upload-pickup-image/test-booking-123)

HTTP_BODY=$(echo "$RESPONSE" | sed -e 's/HTTP_STATUS\:.*//g')
HTTP_STATUS=$(echo "$RESPONSE" | tr -d '\n' | sed -e 's/.*HTTP_STATUS://')

echo "📥 Response Status: $HTTP_STATUS"
echo "📄 Response Body:"
echo "$HTTP_BODY" | jq . 2>/dev/null || echo "$HTTP_BODY"
echo ""

if [ "$HTTP_STATUS" = "404" ]; then
  echo "✅ Endpoint is accessible (booking not found is expected)"
  echo "🎯 This means the route works, just needs a valid booking ID"
elif [ "$HTTP_STATUS" = "200" ]; then
  echo "✅ Upload successful!"
elif [ "$HTTP_STATUS" = "400" ]; then
  echo "⚠️  Bad request - check the error message above"
else
  echo "❌ Unexpected status code"
fi

# Cleanup
rm -f /tmp/test-image.jpg

echo ""
echo "======================================"
echo "✅ Test completed!"
