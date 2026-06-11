# 🃏 UNO Online Multiplayer

A real-time, mobile-first UNO game for 2–6 players. No account needed — just create a room, share the link, and play!

---

## ✨ Features

| Feature | Details |
|---|---|
| **Multiplayer** | 2–6 players via room code or invite link |
| **Real-time** | Socket.IO — zero-refresh gameplay |
| **Full UNO Rules** | Skip, Reverse, Draw 2, Wild, Wild +4, stacking |
| **UNO Button** | Call UNO with 1 card; challenge others who forget |
| **Chat** | In-room chat during lobby and game |
| **Sound FX** | Synthesized Web Audio — no external files |
| **Dark Mode** | Persisted via localStorage |
| **Avatars** | Emoji avatar picker |
| **Leaderboard** | Per-room win tracking |
| **Reconnect** | Rejoin game after disconnect |
| **Mobile-first** | Fully responsive, touch-friendly UI |

---

## 🚀 Quick Start (Local)

### Prerequisites
- Node.js 18+
- npm 9+

### 1. Clone & Install

```bash
git clone https://github.com/yourname/uno-online.git
cd uno-online

# Install root dev deps
npm install

# Install server deps
cd server && npm install && cd ..

# Install client deps
cd client && npm install && cd ..
```

### 2. Configure Environment

```bash
# Server
cp server/.env.example server/.env
# Edit server/.env: set PORT and CLIENT_URL

# Client
cp client/.env.example client/.env
# Edit client/.env: set REACT_APP_SERVER_URL
```

Default `.env` values work for local development without changes.

### 3. Run Development Servers

```bash
# From project root — starts both server and client
npm run dev
```

- **Server**: http://localhost:3001
- **Client**: http://localhost:3000

Open http://localhost:3000 in two browser tabs to test multiplayer.

---

## 📁 Project Structure

```
uno-online/
├── server/                     # Node.js + Express + Socket.IO
│   ├── src/
│   │   ├── index.js            # Server entry point
│   │   ├── models/
│   │   │   ├── UnoGame.js      # Game engine & rules
│   │   │   └── GameStore.js    # In-memory room/game storage
│   │   ├── socket/
│   │   │   └── socketHandlers.js  # All Socket.IO events
│   │   └── routes/
│   │       └── gameRoutes.js   # REST API endpoints
│   ├── package.json
│   └── .env.example
│
├── client/                     # React frontend
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── App.js              # Root component + screen router
│   │   ├── index.js            # React entry point
│   │   ├── styles/
│   │   │   └── global.css      # Design system + UNO theme
│   │   ├── contexts/
│   │   │   └── SocketContext.js  # Global socket + game state
│   │   ├── hooks/
│   │   │   └── useSounds.js    # Web Audio sound effects
│   │   └── components/
│   │       ├── Game/
│   │       │   ├── GameScreen.js     # Main gameplay UI
│   │       │   ├── GameOverScreen.js # Winner + leaderboard
│   │       │   ├── UnoCard.js        # Card component
│   │       │   └── ColorPicker.js    # Wild color selector
│   │       ├── Lobby/
│   │       │   ├── HomeScreen.js     # Create/Join room
│   │       │   └── LobbyScreen.js    # Waiting room
│   │       ├── Chat/
│   │       │   └── ChatPanel.js      # Floating chat
│   │       └── UI/
│   │           └── NotificationToast.js
│   └── package.json
│
├── render.yaml                 # Render.com deployment
├── railway.toml                # Railway deployment
├── vercel.json                 # Vercel deployment (client)
└── package.json                # Root scripts
```

---

## 🃏 UNO Rules Implemented

### Card Types
| Card | Effect |
|---|---|
| **0–9** | Match by color or number |
| **Skip** | Next player loses their turn |
| **Reverse** | Direction flips (acts as Skip in 2-player) |
| **Draw Two** | Next player draws 2 and is skipped |
| **Wild** | Play anytime; choose new color |
| **Wild Draw Four** | Play anytime; choose color; next player draws 4 |

### Special Rules
- **Stacking**: Draw 2 can stack on Draw 2; Wild +4 can stack on Wild +4
- **UNO Call**: Press UNO when you have 1 card. If caught by another player before your next turn, draw 2 penalty cards
- **First card**: Starting card effect applies; Wild cards are reshuffled

---

## 🌐 Deployment

### Option A: Render.com (Recommended — Free tier available)

1. Push your code to GitHub
2. Go to [render.com](https://render.com) → New → Blueprint
3. Connect your repo — Render reads `render.yaml` automatically
4. Set environment variables in the Render dashboard

### Option B: Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway up
```

Set env vars in Railway dashboard:
- `CLIENT_URL` → your frontend URL
- `REACT_APP_SERVER_URL` → your backend URL

### Option C: Manual (VPS / DigitalOcean)

```bash
# Build client
cd client && npm run build

# Copy build to server's public folder (optional — serve static files from Express)
cp -r build ../server/public

# In server/src/index.js add:
# app.use(express.static(path.join(__dirname, '../../client/build')));

# Start server
cd ../server && NODE_ENV=production npm start
```

### Option D: Vercel (Client) + Render (Server)

Deploy the client to Vercel and the server to Render separately. Set `REACT_APP_SERVER_URL` in Vercel to your Render server URL.

---

## 🔧 API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Server health check |
| `GET` | `/api/room/:code` | Room info & joinability |
| `GET` | `/api/room/:code/leaderboard` | Room leaderboard |
| `GET` | `/api/stats` | Active room count |

### Socket.IO Events

#### Client → Server
| Event | Payload | Description |
|---|---|---|
| `room:create` | `{ playerName, avatar }` | Create a new room |
| `room:join` | `{ roomCode, playerName, avatar }` | Join existing room |
| `game:start` | — | Host starts the game |
| `game:playCard` | `{ cardId, chosenColor? }` | Play a card |
| `game:drawCard` | — | Draw from deck |
| `game:callUno` | — | Call UNO |
| `game:challengeUno` | `{ targetPlayerId }` | Challenge player |
| `chat:send` | `{ message }` | Send chat message |
| `game:playAgain` | — | Host resets to lobby |

#### Server → Client
| Event | Description |
|---|---|
| `lobby:state` | Updated lobby/player list |
| `game:started` | Game has begun |
| `game:state` | Full game state (personalized per player) |
| `game:cardPlayed` | Card was played (for animations/sound) |
| `game:cardDrawn` | Card(s) were drawn |
| `game:unoCalled` | Player called UNO |
| `game:unoChallenge` | UNO challenge result |
| `game:over` | Game ended + winner |
| `game:backToLobby` | Reset to lobby |
| `game:notification` | Disconnect/reconnect info |
| `chat:message` | New chat message |

---

## 🔒 Security

- **Server-side validation**: All moves validated on server; clients never trust themselves
- **Card privacy**: Players only receive their own hand; opponents' hands are hidden
- **Rate limiting**: API endpoints limited to 200 requests/15 min
- **Input sanitization**: Names truncated, chat messages stripped
- **Helmet.js**: HTTP security headers applied
- **CORS**: Restricted to configured CLIENT_URL

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, CSS custom properties |
| Backend | Node.js, Express 4 |
| Real-time | Socket.IO 4 |
| Storage | In-memory (GameStore class) |
| Sounds | Web Audio API (no external files) |
| Deploy | Render / Railway / Vercel |

---

## 🧩 Extending the App

### Add MongoDB persistence
1. `npm install mongoose` in server
2. Create schemas for `Room`, `Game`, `Player`
3. Replace `GameStore` Map operations with Mongoose queries
4. Games/leaderboards persist across server restarts

### Add authentication
1. Add `jsonwebtoken` + `bcrypt`
2. Create `/api/auth` routes (register/login)
3. Pass JWT in Socket.IO handshake auth
4. Associate wins with persistent user accounts

### Add spectator mode
1. Add `spectators` array to room
2. Join room socket group but don't add to `players`
3. Receive game state updates without hand data

---

## 📄 License

MIT — free to use, modify, and deploy.
