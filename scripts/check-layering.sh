#!/bin/bash

# Check that frontend apps do not import PrismaClient
# This enforces the layering rule from FDD §12

echo "Checking frontend layering (no PrismaClient imports in web apps)..."

if grep -rn "PrismaClient" apps/web-*/src 2>/dev/null; then
  echo "❌ FAILED: Found PrismaClient imports in frontend apps"
  echo "Frontend apps must never import PrismaClient. Use packages/api-client instead."
  exit 1
fi

echo "✅ PASSED: No PrismaClient imports found in frontend apps"
exit 0
