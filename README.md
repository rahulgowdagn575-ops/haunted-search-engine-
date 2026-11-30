Vesper Search
A haunted-themed live web search engine where any broken, malformed, or unreachable URL—or failed search query—routes directly onto an interactive 3D burning football colosseum (4 - 4) instead of showing a traditional error page.
APP_URL="http://localhost:3000"
Run in Development
Bash
npm run dev
The app runs on http://localhost:3000.
Build & Run in Production
Bash
npm run build
NODE_ENV=production npm start
Type Check
Bash
npm run lint
Controls
404 Burning Stadium
Select / Kick Goal: Click a goal card or click directly on a pitch goal, or press 1 / 2 / 3, A / W / D, or Arrow Keys, then press Space (or click) to kick.
Haunted Endless Runner
Move Lanes: A / D, ← / →, swipe left/right, or on-screen controls
Jump: W, ↑, Space, swipe up, or on-screen controls
Slide: S, ↓, swipe down, or on-screen controls
Project Structure
Text
├── server.ts                        # Express server, /api/check-url, /api/search, SPA fallback
├── index.html                       # Document metadata and fonts
├── vite.config.ts                   # Vite build config + asset copy plugin
└── src/
    ├── App.tsx                      # View routing, broken URL detection, haunted transitions
    ├── audio/horrorAudio.ts         # Procedural Web Audio horror soundscapes & SFX
    ├── components/
    │   ├── SearchHome.tsx           # Haunted search interface & direct ground entry
    │   ├── Stadium404Scene.tsx      # 3D burning colosseum & 3-goal kick selector
    │   ├── HorrorRunnerGame.tsx     # 3D demon & bone endless runner
    │   └── HauntedTransition.tsx    # Photorealistic ghost/cobweb scene transitions
    ├── three/
    │   ├── proceduralTextures.ts    # Procedural textures (kit #1, scoreboard, pitch, bones)
    │   └── stadiumModels.ts         # 3D striker, demons, skeletons, stadium & goal models
    └── types/app.ts                 # Shared view & search types
