# Product Overview

Tank Fighting Game is a real-time multiplayer HTML5 tank combat game. Players control tanks in a 2D arena, shooting at each other while navigating around walls and obstacles.

## Core Features

- Real-time multiplayer gameplay (2-5 players per room)
- Tank movement with physics (acceleration, friction, rotation)
- Shooting mechanics with ammo management and reload system
- Health system with respawn functionality
- Kill/death tracking and scoring
- Static wall obstacles for tactical gameplay
- Lobby system with automatic room management

## Game Flow

1. Players join a lobby and wait for others
2. Game starts when minimum 2 players are ready
3. Players spawn in random positions and fight
4. Game ends after 10 minutes or when only one player remains alive
5. Scores are calculated and displayed
6. Room resets to lobby for next round

## Technical Approach

Built as a client-server architecture using WebSockets for real-time communication. The server handles all game logic and physics to prevent cheating, while clients render the game state and handle input.
