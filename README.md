# SolarPro (SSP) — Pure Frontend Application

Enterprise Solar EPC & Business Management ERP frontend built with React 18, Vite, and React Router 6.

This folder contains **only pure frontend files** with **zero backend keys, cloud database tokens, or server secrets**. It is fully decoupled and ready to run independently or connect to any compatible REST backend.

---

## ⚡ Key Highlights

- **Pure Standalone Frontend**: Operates 100% in-browser without requiring a running backend server or cloud database.
- **Offline / Local Data Persistence**: Uses client-side browser `localStorage` to simulate full persistence for:
  - 👥 Customers management (CRUD)
  - 🔧 Jobs & Workflow pipeline
  - 📦 Inventory / Stock management
  - 💰 Accounts & Invoice billing
  - 🪪 Team roster & permissions
  - 🏢 Organization details, GSTIN, & Company logo upload
  - 🛡️ Platform Admin Portal & Tenant Organization management
- **Zero Secrets**: Contains no hardcoded API keys, Supabase credentials, Firebase configurations, or JWT secrets.
- **Pluggable Backend**: Simply configure `VITE_API_URL` in `.env` whenever you wish to connect to a live backend.

---

## 📁 Project Structure

```
ssp/
├── index.html                  # HTML entry point (clean CSP, responsive font & viewport)
├── vite.config.js              # Vite & Vitest configuration
├── package.json                # Pure frontend dependencies (React, Vite, Axios)
├── .env.example                # Clean environment template (no credentials)
├── .env                        # Local environment configuration
├── .gitignore                  # Standard repository exclusions
└── src/
    ├── main.jsx                # Application root mount
    ├── App.jsx                 # Routing and route guard logic
    ├── ErrorBoundary.jsx       # Global React UI error boundary
    ├── mockService.js          # Standalone client-side mock data engine
    ├── api.js                  # Axios client with automatic mock adapter
    ├── admin/
    │   ├── adminApi.js         # Dedicated admin client
    │   ├── AdminDashboard.jsx  # Multi-tenant organization manager
    │   └── AdminLogin.jsx      # Admin login interface
    ├── components/
    │   ├── Layout.jsx          # App sidebar layout & header
    │   └── OfflineBanner.jsx   # Network status monitor
    ├── pages/
    │   ├── Accounts.jsx        # Invoicing, GST calculations & payment status
    │   ├── Customers.jsx       # Customer database & address book
    │   ├── Dashboard.jsx       # Operational metrics & status overview
    │   ├── Jobs.jsx            # Project pipeline & installation stages
    │   ├── Login.jsx           # Portal login (User & Admin tabs)
    │   ├── Settings.jsx        # Company profile, GSTIN & logo customizer
    │   ├── Stock.jsx           # Solar panels, inverters & components stock
    │   ├── Team.jsx            # Team members & assignments
    │   └── Users.jsx           # System user management
    └── tests/
        ├── ErrorBoundary.test.jsx
        └── setup.js
```

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Development Server
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Build for Production
```bash
npm run build
```

### 4. Run Unit Tests
```bash
npm run test
```
