# Project Structure

## Root Directory

- `package.json` - Node.js dependencies and scripts
- `railway.toml` - Railway deployment configuration
- `vercel.json` - Vercel deployment configuration
- `README.md` - Project documentation

## Server (`/server`)

Core game server implementation with modular architecture:

- `server.js` - Main entry point, Express server, Socket.IO setup, room management
- `gameRoom.js` - Game room management, player lifecycle, game state coordination
- `gameLogic.js` - Core game mechanics, physics, collision detection, game rules
- `player.js` - Player entity with movement, shooting, health, and serialization

## Client (`/client`)

Frontend game client with separation of concerns:

- `index.html` - Main HTML structure with game screens and UI elements
- `css/` - Stylesheets for game UI and visual design
- `js/` - Client-side JavaScript modules:
  - `game.js` - Main game client and rendering
  - `tank.js` - Tank entity and rendering
  - `bullet.js` - Bullet physics and rendering
  - `network.js` - Socket.IO client communication
  - `ai.js` - AI opponent logic (for solo mode)

## Configuration

- `.kiro/` - Kiro IDE configuration and steering rules
- `node_modules/` - NPM dependencies (auto-generated)

## Architecture Principles

- **Server Authority**: All game logic runs on server to prevent cheating
- **Modular Design**: Separate classes for Player, GameRoom, GameLogic
- **Event-Driven**: Socket.IO events for all client-server communication
- **Static Assets**: Client files served directly by Express
- **Health Monitoring**: Built-in health check endpoint for deployment platforms
