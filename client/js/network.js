class NetworkManager {
    constructor() {
        this.socket = null;
        this.connected = false;
        this.playerId = null;
        this.playerName = '';
        this.gameState = null;
        this.callbacks = {};
    }

    connect() {
        this.socket = io({
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            maxReconnectionAttempts: 5,
            timeout: 20000,
            forceNew: true
        });

        this.socket.on('connect', () => {
            this.connected = true;
            console.log('Connected to server');
            this.trigger('connected');
        });

        this.socket.on('disconnect', (reason) => {
            this.connected = false;
            console.log('Disconnected from server:', reason);
            this.trigger('disconnected', reason);
        });

        this.socket.on('reconnect', (attemptNumber) => {
            console.log('Reconnected to server after', attemptNumber, 'attempts');
            this.trigger('reconnected', attemptNumber);
        });

        this.socket.on('reconnect_error', (error) => {
            console.error('Reconnection failed:', error);
            this.trigger('reconnect_error', error);
        });

        this.socket.on('game-state', (gameState) => {
            this.gameState = gameState;
            this.trigger('game-state', gameState);
        });

        this.socket.on('player-joined', (data) => {
            console.log('Player joined:', data.playerName);
            this.trigger('player-joined', data);
        });

        this.socket.on('player-left', (data) => {
            console.log('Player left:', data.playerName);
            this.trigger('player-left', data);
        });

        this.socket.on('game-started', () => {
            console.log('Game started');
            this.trigger('game-started');
        });

        this.socket.on('game-over', (data) => {
            console.log('Game over:', data);
            this.trigger('game-over', data);
        });

        this.socket.on('player-killed', (data) => {
            this.trigger('player-killed', data);
        });

        this.socket.on('bullet-hit', (data) => {
            this.trigger('bullet-hit', data);
        });

        this.socket.on('lobby-update', (data) => {
            this.trigger('lobby-update', data);
        });

        this.socket.on('error', (error) => {
            console.error('Socket error:', error);
            this.trigger('error', error);
        });
    }

    joinGame(playerName) {
        if (!this.connected) return false;

        this.playerName = playerName;
        this.socket.emit('join-game', { playerName });
        return true;
    }

    leaveGame() {
        if (!this.connected) return;

        this.socket.emit('leave-game');
    }

    startGame() {
        if (!this.connected) return;

        this.socket.emit('start-game');
    }

    sendInput(input) {
        if (!this.connected) return;

        this.socket.emit('player-input', input);
    }

    sendShoot(bulletData) {
        if (!this.connected) return;

        this.socket.emit('player-shoot', bulletData);
    }

    on(event, callback) {
        if (!this.callbacks[event]) {
            this.callbacks[event] = [];
        }
        this.callbacks[event].push(callback);
    }

    off(event, callback) {
        if (!this.callbacks[event]) return;

        const index = this.callbacks[event].indexOf(callback);
        if (index > -1) {
            this.callbacks[event].splice(index, 1);
        }
    }

    trigger(event, data) {
        if (!this.callbacks[event]) return;

        this.callbacks[event].forEach(callback => {
            try {
                callback(data);
            } catch (error) {
                console.error('Error in event callback:', error);
            }
        });
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
        this.connected = false;
        this.playerId = null;
        this.gameState = null;
    }

    isConnected() {
        return this.connected;
    }

    getPlayerId() {
        return this.playerId;
    }

    getPlayerName() {
        return this.playerName;
    }

    getGameState() {
        return this.gameState;
    }
}