Write-Host "🚀 Launching PayPulse AI Platform..." -ForegroundColor Cyan

# 1. Setup Backend
Write-Host "📦 Preparing Backend..." -ForegroundColor Yellow
cd backend
# Check if node_modules exists, if not install
if (!(Test-Path "node_modules")) {
    npm install
}

# Run Seeding
Write-Host "🌱 Seeding Database..." -ForegroundColor Green
npm run seed

# Start Backend in a new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm run dev" -WindowStyle Normal

# 2. Setup Frontend
Write-Host "📦 Preparing Frontend..." -ForegroundColor Yellow
cd ..
cd frontend
if (!(Test-Path "node_modules")) {
    npm install
}

# Start Frontend in a new window
Write-Host "✨ Starting Dashboard..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm run dev" -WindowStyle Normal

Write-Host "✅ PayPulse AI is now running!" -ForegroundColor Cyan
Write-Host "🔗 API: http://localhost:5000"
Write-Host "🔗 Dashboard: http://localhost:5173"
