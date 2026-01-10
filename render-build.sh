#!/usr/bin/env bash
# Exit on error
set -o errexit

echo "📦 Installing dependencies..."
npm install

echo "🌐 Installing Chrome for Puppeteer..."
npx puppeteer browsers install chrome

echo "✅ Build completed successfully!"
