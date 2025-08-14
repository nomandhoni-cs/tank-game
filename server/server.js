const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const GameRoom = require('./gameRoom');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static(path.join(__dirname, '../client')));
app.use('/soundeffects', express.static(path.join(__dirname, '../soundeffects')));

// Game rooms management
const gameRooms = new Map();
let roomIdCounter = 0;

// Socket connection handling
io.on('connection', (socket) => {
    console.log('Player connected:', socket.id);

    let currentRoom = null;
    let playerData = null;

    socket.on('join-game', (data) => {
        try {
            playerData = {
                id: socket.id,
                name: data.playerName,
                socket: socket
            };

            // Find or create a room
            let room = findAvailableRoom() || createNewRoom();
            currentRoom = room;

            // Add player to room
            room.addPlayer(playerData);
            socket.join(room.id);

            console.log(`Player ${data.playerName} joined room ${room.id}`);

            // Send lobby update
            io.to(room.id).emit('lobby-update', {
                players: room.getPlayerList(),
                roomId: room.id
            });

        } catch (error) {
            console.error('Error joining game:', error);
            socket.emit('error', 'Failed to join game');
        }
    });

    socket.on('start-game', () => {
        if (currentRoom && currentRoom.canStart()) {
            currentRoom.startGame();
            io.to(currentRoom.id).emit('game-started');
            console.log(`Game started in room ${currentRoom.id}`);
        }
    });

    socket.on('player-input', (input) => {
        if (currentRoom && currentRoom.isGameActive()) {
            currentRoom.handlePlayerInput(socket.id, input);
        }
    });

    socket.on('player-shoot', (bulletData) => {
        if (currentRoom && currentRoom.isGameActive()) {
            currentRoom.handlePlayerShoot(socket.id, bulletData);
        }
    });

    socket.on('leave-game', () => {
        if (currentRoom) {
            currentRoom.removePlayer(socket.id);
            socket.leave(currentRoom.id);

            // Update lobby
            io.to(currentRoom.id).emit('lobby-update', {
                players: currentRoom.getPlayerList(),
                roomId: currentRoom.id
            });

            // Clean up empty rooms
            if (currentRoom.isEmpty()) {
                gameRooms.delete(currentRoom.id);
                console.log(`Room ${currentRoom.id} deleted (empty)`);
            }

            currentRoom = null;
        }
    });

    socket.on('disconnect', () => {
        console.log('Player disconnected:', socket.id);

        if (currentRoom) {
            currentRoom.removePlayer(socket.id);

            // Notify other players
            io.to(currentRoom.id).emit('player-left', {
                playerId: socket.id,
                playerName: playerData ? playerData.name : 'Unknown'
            });

            // Update lobby
            io.to(currentRoom.id).emit('lobby-update', {
                players: currentRoom.getPlayerList(),
                roomId: currentRoom.id
            });

            // Clean up empty rooms
            if (currentRoom.isEmpty()) {
                gameRooms.delete(currentRoom.id);
                console.log(`Room ${currentRoom.id} deleted (empty)`);
            }
        }
    });
});

function findAvailableRoom() {
    for (let room of gameRooms.values()) {
        if (room.canJoin()) {
            return room;
        }
    }
    return null;
}

function createNewRoom() {
    const roomId = `room_${++roomIdCounter}`;
    const room = new GameRoom(roomId, io);
    gameRooms.set(roomId, room);
    console.log(`Created new room: ${roomId}`);
    return room;
}

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        rooms: gameRooms.size,
        uptime: process.uptime()
    });
});

// Start server
server.listen(PORT, () => {
    console.log(`Tank Fighting Game server running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});