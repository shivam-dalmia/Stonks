# 📈 Stonks - Paper Trading Platform

> A full-stack paper trading platform with real-time market data, built for educational trading simulation.

[![Next.js](https://img.shields.io/badge/Next.js-15.5.4-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.1.0-61DAFB?style=for-the-badge&logo=react)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.116.1-009688?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python)](https://www.python.org/)

**Stonks** is a comprehensive paper trading application that allows users to practice stock trading with virtual money using real-time market data from Alpaca Markets. Built as a COMP 413 course project at Rice University, it demonstrates modern full-stack development with cloud-native architecture.

---

## 🎯 Key Features

- **Real-Time Market Data** - Live stock prices and historical data via Alpaca Markets API
- **Multi-Wallet Portfolios** - Create and manage multiple trading portfolios simultaneously
- **Interactive Charts** - Beautiful candlestick and line charts with multiple timeframes (1D, 1W, 1M, 1Y)
- **Paper Trading** - Execute buy/sell orders with virtual money, no financial risk
- **Google OAuth** - Secure authentication with Google single sign-on
- **Portfolio Analytics** - Track performance, holdings, and transaction history
- **Responsive Design** - Modern dark-themed UI built with TailwindCSS
- **Background Jobs** - Automated market data polling and cache management

---

## 🎥 Demo

> **[📹 Watch Demo Video](https://youtu.be/z8xNo7rBNLc)** - 3 minute walkthrough of all features

### Screenshots

<table>
  <tr>
    <td><img src="screenshots/dashboard.png" alt="Dashboard" width="400"/><br/><b>Dashboard</b> - Portfolio overview with real-time values</td>
    <td><img src="screenshots/stock-details.png" alt="Stock Detail" width="400"/><br/><b>Stock Detail</b> - Interactive charts and company info</td>
  </tr>
  <tr>
    <td><img src="screenshots/trading.png" alt="Trading" width="400"/><br/><b>Trading Interface</b> - Buy/sell stocks with live pricing</td>
    <td><img src="screenshots/account.png" alt="Account" width="400"/><br/><b>Account Management</b> - Profile and wallet settings</td>
  </tr>
</table>

---

## 🛠️ Tech Stack

### Frontend
- **Framework**: Next.js 15.5.4 (App Router)
- **UI Library**: React 19.1.0
- **Language**: TypeScript 5.9.3
- **Styling**: TailwindCSS 4
- **Charts**: Lightweight Charts 5.0.9, Recharts 3.2.1
- **Icons**: Heroicons 2.2.0
- **Testing**: Cypress 15.4.0

### Backend
- **Framework**: FastAPI 0.116.1
- **Language**: Python 3.10+
- **Server**: Uvicorn (ASGI)
- **Validation**: Pydantic 2.11.9
- **Job Scheduler**: APScheduler 3.10.4
- **Testing**: Pytest 8.4.2

### Database & APIs
- **Database**: Google Cloud BigTable (NoSQL, columnar)
- **Market Data**: Alpaca Markets API, yfinance
- **Authentication**: Google OAuth 2.0
- **Containerization**: Docker

### DevOps
- **CI/CD**: GitHub Actions
- **Linting**: Ruff (Python), ESLint (TypeScript)
- **Version Control**: Git

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                         Frontend (Next.js)                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  Dashboard   │  │ Stock Detail │  │  Buy/Sell    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└────────────────────────────┬────────────────────────────────┘
                             │ HTTP/REST API
                             ▼
┌─────────────────────────────────────────────────────────────┐
│                      Backend (FastAPI)                       │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │   Auth   │  │  Wallets │  │ Trading  │  │  Market  │   │
│  │  Routes  │  │  Routes  │  │  Routes  │  │  Routes  │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
│                             │                                │
│  ┌──────────────────────────┼──────────────────────────┐   │
│  │  Background Jobs (APScheduler)                       │   │
│  │  • Alpaca Poller  • Daily Backfill  • Cache Mgmt    │   │
│  └──────────────────────────────────────────────────────┘   │
└────────────┬───────────────────────────┬────────────────────┘
             │                           │
             ▼                           ▼
┌─────────────────────────┐  ┌─────────────────────────┐
│  Google Cloud BigTable  │  │   Alpaca Markets API    │
│  • Users                │  │   • Real-time quotes    │
│  • Wallets              │  │   • Historical OHLCV    │
│  • Transactions         │  │   • Market status       │
│  • OHLCV Bars           │  │                         │
└─────────────────────────┘  └─────────────────────────┘
```

### Data Flow

1. **User Authentication**: Google OAuth 2.0 → Session cookie → Backend validates
2. **Market Data**: Background job polls Alpaca API → Caches in-memory → Stores in BigTable
3. **Trading**: User places order → Backend validates → Updates wallet + holdings → Logs transaction
4. **Portfolio View**: Frontend requests wallet data → Backend aggregates from BigTable → Returns JSON

---

## 🚀 Getting Started

### Prerequisites

- **Docker** (for BigTable emulator)
- **Python 3.10+** with pip
- **Node.js 20+** with npm
- **Google Cloud Account** (for OAuth credentials)
- **Alpaca Markets Account** (free paper trading)

### Installation

#### 1. Clone the Repository

```bash
git clone https://github.com/shivam-dalmia/Stonks.git
cd Stonks
```

#### 2. Set Up Environment Variables

```bash
# Backend
cp .env.example backend/.env
# Edit backend/.env with your credentials (see Configuration section below)
```

#### 3. Install Dependencies

**Backend:**
```bash
cd backend
pip install -r requirements.txt
```

**Frontend:**
```bash
cd stonks-frontend
npm install
```

### Configuration

#### Get Google OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable Google+ API
4. Create OAuth 2.0 credentials (Web application)
5. Add authorized redirect URI: `http://localhost:8000/auth/google/callback`
6. Download `client_secrets.json` and place in `backend/secrets/`
7. Copy Client ID and Secret to `backend/.env`

#### Get Alpaca API Keys

1. Sign up at [Alpaca Markets](https://alpaca.markets/)
2. Navigate to Paper Trading account
3. Generate API Key and Secret
4. Add to `backend/.env`

#### Edit `backend/.env`

```env
# Google OAuth
GOOGLE_CLIENT_ID=your_actual_client_id
GOOGLE_CLIENT_SECRET=your_actual_client_secret
SESSION_SECRET=any_random_string_min_32_chars

# Database (use "emulator" for local development)
DB_TYPE=emulator
BIGTABLE_EMULATOR_HOST=localhost:8086

# Alpaca Markets
ALPACA_API_KEY=your_alpaca_api_key
ALPACA_SECRET_KEY=your_alpaca_secret_key
```

### Running the Application

You need **3 terminal windows** running simultaneously:

#### Terminal 1: Start BigTable Emulator

```bash
docker run -p 127.0.0.1:8086:8086 --rm google/cloud-sdk \
  gcloud beta emulators bigtable start --host-port=0.0.0.0:8086
```

#### Terminal 2: Start Backend

```bash
cd backend
uvicorn src.main:app --reload --host localhost --port 8000
```

Backend will be available at:
- API: http://localhost:8000
- Interactive Docs: http://localhost:8000/docs
- Health Check: http://localhost:8000/health

#### Terminal 3: Start Frontend

```bash
cd stonks-frontend
npm run dev
```

Frontend will be available at: http://localhost:3000

### First Time Setup

1. Open http://localhost:3000
2. Click "Login with Google"
3. Authenticate with your Google account
4. You'll be redirected to the dashboard with a default wallet ($100,000 starting cash)

---

## 📚 API Documentation

The backend provides a RESTful API with the following endpoints:

### Authentication
- `GET /auth/google/login` - Initiate Google OAuth flow
- `GET /auth/google/callback` - OAuth callback handler
- `POST /auth/logout` - Invalidate session

### Users
- `GET /users/me` - Get current user profile
- `PATCH /users/me` - Update user profile

### Wallets
- `GET /wallets` - List all user wallets
- `POST /wallets` - Create new wallet
- `PUT /wallets/rename` - Rename wallet
- `DELETE /wallets` - Delete wallet
- `GET /wallets/{id}/timeseries` - Get wallet performance history

### Trading
- `POST /buy` - Execute market buy order
- `POST /sell` - Execute market sell order
- `GET /transactions` - Get transaction history

### Market Data
- `GET /market/bars` - Get OHLCV historical data
- `GET /market/quotes` - Get latest stock quotes
- `GET /market/detail` - Get detailed stock information

**Full API documentation**: Visit http://localhost:8000/docs when running locally

---

## 🗄️ Database Schema

### BigTable Design

**Users Table** (`USER#<google_sub>`)
- Stores user profiles with Google account information

**Wallets Table** (`USER#<user_sub>#WALLET#<wallet_uuid>`)
- Portfolio data with cash balance and stock holdings
- Efficient user→wallets lookups via prefix scan

**Transactions Table** (`WALLET#<wallet_uuid>#<reverse_timestamp>#<event_uuid>`)
- Append-only transaction log
- Reverse timestamp enables recent-first queries

**Bars Tables** (minute/hour/day)
- Time-series OHLCV market data
- Row key: `<symbol>#<reverse_timestamp>`

---

## 🧪 Testing

### Backend Tests

```bash
cd backend
pytest tests/
```

Test coverage includes:
- API endpoint validation
- User CRUD operations
- Wallet management
- Transaction logging
- Session authentication

### Frontend Tests

```bash
cd stonks-frontend
npm run cypress        # Interactive mode
npm run test:e2e       # Headless mode
```

E2E tests cover:
- Dashboard functionality
- Stock detail pages
- Buy/sell flows
- API integration

---

## 🚢 Deployment

The project includes Docker configurations and CI/CD workflows for deployment:

### Docker Build

**Backend:**
```bash
cd backend
docker build -t stonks-backend .
docker run -p 8000:8000 stonks-backend
```

**Frontend:**
```bash
cd stonks-frontend
docker build -t stonks-frontend .
docker run -p 3000:3000 stonks-frontend
```

### CI/CD

GitHub Actions workflows automatically run on push:
- **Backend CI**: Linting (Ruff) + Pytest with BigTable emulator
- **Frontend CI**: Linting (ESLint) + Build + Cypress E2E tests

---

## 🔒 Security

- **OAuth 2.0** authentication with CSRF protection
- **HttpOnly, Secure** session cookies prevent XSS attacks
- **Session-based auth** (not JWT) with server-side validation
- **Input validation** via Pydantic models
- **No SQL injection** risk (NoSQL database)
- **Environment secrets** never committed to repository

---

## 📈 Future Enhancements

- [ ] **Limit Orders** - Buy/sell at specific price points
- [ ] **WebSocket Integration** - Real-time price updates without polling
- [ ] **Advanced Analytics** - Sharpe ratio, portfolio benchmarking vs S&P 500
- [ ] **Social Features** - Public portfolios, leaderboards, copy trading
- [ ] **Mobile App** - React Native or Flutter implementation
- [ ] **Extended Markets** - Cryptocurrency, forex, commodities
- [ ] **Price Alerts** - Email/SMS notifications for price targets
- [ ] **Tax Reporting** - Export transaction history for tax simulation

---

## 👥 Team & Collaboration

This project was developed collaboratively by a team of students for COMP 413 at Rice University. The Git history shows 40+ feature branches merged through pull requests, demonstrating:

- Feature branch workflow
- Code reviews and PR-based development
- CI/CD integration
- Agile development practices

Key features developed:
- **Trading Engine**: Buy/sell functionality, fractional shares
- **Portfolio Management**: Multi-wallet support, timeseries tracking
- **Market Data**: Real-time polling, historical data backfill
- **UI/UX**: Dashboard, stock details, dark mode, responsive design
- **Infrastructure**: Database schema, API design, testing, deployment

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **Alpaca Markets** - For providing free paper trading API
- **Google Cloud Platform** - BigTable database and OAuth services
- **Rice University** - COMP 413 course project
- **Next.js Team** - Excellent React framework
- **FastAPI Team** - Modern Python web framework

<div align="center">
  <p>Built with ❤️ for learning and practicing stock trading</p>
  <p>⭐ Star this repo if you found it helpful!</p>
</div>
