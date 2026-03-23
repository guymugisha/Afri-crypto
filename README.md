# AfriCrypto 🌍₿
### Crypto & Forex Tracker for Africa

A real-time cryptocurrency and foreign exchange tracking application tailored for African markets. Users can monitor live crypto prices, convert between cryptocurrencies and African currencies (RWF, KES, NGN), and save their favorite coins — all from a clean, fast dashboard.

---

## 🎯 Features

- **Live Crypto Dashboard** — Top 50 coins by market cap, updated every 60 seconds via CoinGecko API
- **Search & Sort** — Filter by coin name/symbol; sort by price, 24h change, market cap, or volume
- **Multi-currency Display** — View prices in USD, RWF, KES, or NGN
- **Converter** — Convert any crypto amount to African currencies, or convert between currencies (RWF ↔ KES ↔ NGN ↔ USD)
- **Live Forex Rates** — Real-time African currency exchange rates via ExchangeRate-API
- **Favorites System** — Star coins and access them from your personal Favorites tab
- **User Authentication** — Register/login with localStorage-based auth (per-user favorites)
- **Live Ticker** — Scrolling real-time price ticker at the top
- **Fully Responsive** — Works on mobile and desktop

---

## 🔌 APIs Used

| API | Purpose | Documentation |
|-----|---------|---------------|
| [CoinGecko API](https://www.coingecko.com/en/api) | Live cryptocurrency prices, market cap, volume | https://docs.coingecko.com/reference/introduction |
| [ExchangeRate-API](https://www.exchangerate-api.com) | Live forex rates (USD → RWF, KES, NGN) | https://www.exchangerate-api.com/docs/overview |

**Credit:** Market data provided free by CoinGecko. Forex rates provided by ExchangeRate-API.

---

## 🚀 Running Locally

### Option 1: Open directly in browser

```bash
git clone https://github.com/guymugisha/africrypto.git
cd africrypto
```

Open `index.html` in your browser. **Note:** Due to browser CORS policies, some API calls may be blocked when opening as a file. Use Option 2 for best results.

### Option 2: Local web server (recommended)

```bash
# Python 3
python3 -m http.server 8080

# Then visit: http://localhost:8080
```

### Option 3: Docker (recommended for deployment)

```bash
# Build the image
docker build -t africrypto .

# Run locally
docker run -p 8080:80 africrypto

# Visit: http://localhost:8080
```

---

## 🔑 API Key Setup

1. Register at [https://www.exchangerate-api.com](https://www.exchangerate-api.com) for a free API key
2. Open `js/app.js` and replace line 10:
   ```js
   const EXCHANGE_API_KEY = 'YOUR_EXCHANGERATE_API_KEY';
   ```
   with your actual key:
   ```js
   const EXCHANGE_API_KEY = 'abc123yourkeyhere';
   ```
3. CoinGecko requires **no API key** on the free tier.

> ⚠️ **Security Note:** Do not commit your API key to a public repository. For production, proxy API calls through a backend server that reads from environment variables.

---

## 🖥️ Deployment to Web Servers

### Infrastructure

| Server | IP Address | Role |
|--------|-----------|------|
| web-01 | 3.86.16.111 | Web server |
| web-02 | 13.222.214.21 | Web server |
| lb-01  | (lb IP) | HAProxy load balancer |

### Step 1: Push code to GitHub

```bash
git add .
git commit -m "AfriCrypto app"
git push origin main
```

### Step 2: Deploy to both web servers

Run this on **both web-01 and web-02**:

```bash
# SSH into server
ssh ubuntu@3.86.16.111  # (repeat for web-02)

# Install Docker if not already installed
sudo apt update && sudo apt install -y docker.io
sudo systemctl enable docker && sudo systemctl start docker

# Clone the repo
git clone https://github.com/guymugisha/africrypto.git
cd africrypto

# Build and run the Docker container
sudo docker build -t africrypto .
sudo docker run -d --name africrypto --restart=always -p 80:80 africrypto

# Verify it's running
curl http://localhost
```

### Step 3: Configure HAProxy Load Balancer

SSH into **lb-01** and edit the HAProxy config:

```bash
ssh ubuntu@<lb-01-ip>
sudo nano /etc/haproxy/haproxy.cfg
```

Add/update the backend section:

```haproxy
frontend africrypto_front
    bind *:80
    default_backend africrypto_back

backend africrypto_back
    balance roundrobin
    server web01 3.86.16.111:80 check
    server web02 13.222.214.21:80 check
```

Restart HAProxy:

```bash
sudo systemctl restart haproxy
sudo systemctl status haproxy
```

### Step 4: Verify Load Balancing

```bash
# Hit the load balancer multiple times and check X-Served-By header
for i in {1..6}; do curl -s -I http://<lb-01-ip> | grep X-Served-By; done
```

You should see alternating server hostnames confirming round-robin balancing.

---

## 🐳 Docker Notes

The app runs in an Nginx Alpine container:
- **Base image:** `nginx:alpine` (lightweight, ~5MB)
- **Security headers** set including `X-Served-By` for load balancer verification
- **Gzip compression** enabled
- **Static asset caching** configured for performance

To update the running container after code changes:

```bash
sudo docker stop africrypto && sudo docker rm africrypto
sudo docker build -t africrypto .
sudo docker run -d --name africrypto --restart=always -p 80:80 africrypto
```

---

## ⚠️ Error Handling

- **CoinGecko down:** Error state shown with a Retry button; no crash
- **ExchangeRate-API down/invalid key:** App falls back to approximate hardcoded rates so the converter still works
- **No search results:** User-friendly empty state message
- **Invalid auth:** Clear error messages with field validation

---

## 🏗️ Project Structure

```
africrypto/
├── index.html          # Main app (single-page)
├── css/
│   └── style.css       # All styles
├── js/
│   ├── auth.js         # Authentication (localStorage)
│   └── app.js          # API calls, rendering, converter logic
├── Dockerfile          # Docker build config
├── nginx.conf          # Nginx server config
├── .gitignore
└── README.md
```

---

## 🧪 Testing Checklist

- [ ] Register a new account
- [ ] Login and logout
- [ ] Dashboard loads coins within 5 seconds
- [ ] Search filters coins correctly
- [ ] Sort columns work (click column header)
- [ ] Currency dropdown changes prices
- [ ] Converter returns correct values
- [ ] Forex rates panel loads
- [ ] Star a coin → appears in Favorites
- [ ] Access via load balancer URL → app works

---

## 📚 Resources & Libraries

- [CoinGecko API Documentation](https://docs.coingecko.com/reference/introduction)
- [ExchangeRate-API Documentation](https://www.exchangerate-api.com/docs/overview)
- [Syne Font — Google Fonts](https://fonts.google.com/specimen/Syne)
- [Space Mono Font — Google Fonts](https://fonts.google.com/specimen/Space+Mono)
- [Nginx Alpine Docker Image](https://hub.docker.com/_/nginx)
- [HAProxy Documentation](https://www.haproxy.org/#docs)

---

## 📌 Challenges & Solutions

**Challenge 1: CORS with ExchangeRate-API**
Some browsers block cross-origin requests from `file://`. Solved by always running through a local or Docker web server.

**Challenge 2: CoinGecko rate limits**
Free tier allows ~10-30 calls/min. Solved by caching the response in-memory and only refreshing every 60 seconds.

**Challenge 3: Currency conversion accuracy**
Needed to handle both directions (crypto → fiat and fiat → fiat) using a single USD-base rate table. Solved by normalizing everything through USD internally.

---

## 👤 Author

**Guy Mugisha** — ALU DevOps Assignment, March 2025  
GitHub: [@guymugisha](https://github.com/guymugisha)

---

*Built with ❤️ for Africa*
