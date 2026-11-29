Vesper Search
A haunted-themed live web search engine where any broken, malformed, or unreachable URL—or failed search query—routes directly onto an interactive 3D burning football colosseum (4 - 4) instead of showing a traditional error page.
Features
Haunted Search Home (SearchHome): Realistic abandoned stadium backdrop with mist apparitions, cobweb overlays, continuous Web Audio horror ambience (with mute toggle), live web search grounded via Gemini, and a direct Enter the Ground portal.
Direct-to-Ground 404 Routing: Entering malformed URLs, unknown local or hash routes, parked/soft-404 destinations, unreachable domains, or encountering a failed /api/search response routes straight into the 3D burning stadium with no error screen.
3D Burning Football Stadium (Stadium404Scene):
Striker #1 in weathered white kit standing over the football at center pitch.
Glowing MY TEAM | DEMON FC (4 - 4) marquee scoreboard, cheering skeleton crowd in Gothic stone arches, horned Demon FC defenders and towering Demon goalkeeper, perimeter flames, flying bats, storm lightning, and silver-blue moon.
Three kickable goal directions with glowing pitch arrows and projected direction cards:
Left (1 / A / ←): Crypt Run (3D haunted endless runner)
Center (2 / W / ↑): Back to Home Page
Right (3 / D / →): Inferno Run (3D haunted endless runner)
3D Haunted Endless Runner (HorrorRunnerGame):
Three-lane Temple Run–inspired escape as striker #1 pursued by a towering Demon Overlord.
Dodge horned Demon guards, jump crossed-bone barricades and skull-lined flaming crypt pits, slide under swinging bone scythes, collect cursed souls, and return to the home page on capture.
Procedural Cinematic Horror Audio (horrorAudio.ts): Real-time Web Audio synthesizer generating wind howls, spectral moans, storm thunder, fire crackle, bat chirps, heartbeat pulses, and kick/goal effects.
Tech Stack
Frontend: React 19, TypeScript, Vite, Tailwind CSS v4, Three.js, Lucide React, Motion
Backend: Express (server.ts) with @google/genai (gemini-4-hydrogen + Google Search grounding) and server-side URL reachability/soft-404 inspection
Getting Started
Prerequisites
Node.js 22+
A Gemini API key (GEMINI_API_KEY) for live /api/search results (optional if only exploring the 3D 404 ground and runner; failed searches automatically route to the burning stadium)
Installation
Bash
npm install
Environment Variables
Create a .env file from .env.example:
Env
GEMINI_API_KEY="your-gemini-api-key"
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
