# Technology Stack

## Backend

- **Runtime**: Node.js 18.x
- **Framework**: Express.js for HTTP server
- **Real-time Communication**: Socket.IO for WebSocket connections
- **Architecture**: Event-driven with game rooms and tick-based updates

## Frontend

- **Client**: Vanilla HTML5, CSS3, JavaScript
- **Rendering**: HTML5 Canvas for game graphics
- **Real-time**: Socket.IO client for server communication

## Dependencies

- `express`: Web server framework
- `socket.io`: Real-time bidirectional communication
- `nodemon`: Development auto-restart (dev dependency)

## Deployment

- **Primary**: Railway (nixpacks builder)
- **Alternative**: Vercel (serverless functions)
- **Health Check**: `/health` endpoint for monitoring

## Common Commands

### Development

```bash
npm run dev          # Start with nodemon for auto-restart
npm start           # Production start
```

### Installation

```bash
npm install         # Install all dependencies
```

### Deployment

- Railway: Automatic deployment via git push
- Vercel: Automatic deployment via git integration
- Health check available at `/health` endpoint

## Architecture Patterns

- **Game Loop**: Server-side tick-based updates at 20 FPS
- **State Management**: Centralized game state on server
- **Event System**: Socket.IO events for all client-server communication
- **Room Management**: Automatic room creation and cleanup
- **Physics**: Simple 2D collision detection and movement
