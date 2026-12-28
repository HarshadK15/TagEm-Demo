import React, { useState, useEffect } from 'react';
import './App.css';
import axios from 'axios';

const BACKEND_URL = "http://127.0.0.1:8000";
const API = `${BACKEND_URL}/api`;

// Auth Context
const AuthContext = React.createContext();

const useAuth = () => {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`);
      setUser(response.data);
    } catch (error) {

      console.error('Failed to fetch user:');
      logout();
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const response = await axios.post(`${API}/auth/login`, { email, password });
      const { token: newToken, user: userData } = response.data;


      setToken(newToken);
      setUser(userData);
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;

      return { success: true };
    } catch (error) {
      const errorMessage = typeof error.response?.data?.detail === "string" ? error.response.data.detail : error.response?.data?.message || 'Login failed';
      return { success: false, error: typeof errorMessage === 'string' ? errorMessage : JSON.stringify(errorMessage) };
    }
  };

  const signup = async (name, email, password) => {
    try {
      const response = await axios.post(`${API}/auth/signup`, { name, email, password });
      const { token: newToken, user: userData } = response.data;


      setToken(newToken);
      setUser(userData);
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;

      return { success: true };
    } catch (error) {
      const errorMessage = typeof error.response?.data?.detail === "string" ? error.response.data.detail : error.response?.data?.message || 'Signup failed';
      return { success: false, error: typeof errorMessage === 'string' ? errorMessage : JSON.stringify(errorMessage) };
    }
  };

  const logout = () => {
    delete axios.defaults.headers.common.Authorization;
    setToken(null);
    setUser(null);
    delete axios.defaults.headers.common['Authorization'];
  };

  return (
    <AuthContext.Provider value={{ user, token, login, signup, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

// Auth Components
const LoginForm = ({ onSwitchToSignup }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const result = await login(email, password);
    if (!result.success) {
      setError(result.error);
    }
    setLoading(false);
  };

  return (
    <div className="max-w-md mx-auto mt-8 p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-6 text-center">Login to TagEm</h2>

      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="mb-4">
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Email
          </label>
          <input
            type="email" placeholder="player1@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div className="mb-6">
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Password
          </label>
          <input
            type="password" minLength={8} maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline disabled:opacity-50"
        >
          {loading ? 'Logging in...' : 'Login'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-gray-600">
        Don't have an account?{' '}
        <button
          onClick={onSwitchToSignup}
          className="text-blue-500 hover:text-blue-700"
        >
          Sign up
        </button>
      </p>
    </div>
  );
};

const SignupForm = ({ onSwitchToLogin }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { signup } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const result = await signup(name, email, password);
    if (!result.success) {
      setError(result.error);
    }
    setLoading(false);
  };

  return (
    <div className="max-w-md mx-auto mt-8 p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-6 text-center">Join TagEm</h2>

      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="mb-4">
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div className="mb-4">
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Email
          </label>
          <input
            type="email" placeholder="player1@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div className="mb-6">
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Password
          </label>
          <input
            type="password" minLength={8} maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline disabled:opacity-50"
        >
          {loading ? 'Creating account...' : 'Sign Up'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-gray-600">
        Already have an account?{' '}
        <button
          onClick={onSwitchToLogin}
          className="text-blue-500 hover:text-blue-700"
        >
          Login
        </button>
      </p>
    </div>
  );
};

// Game Components
const GameLobby = ({ onGameSelect }) => {
  const [games, setGames] = useState([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [gameName, setGameName] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchGames();
  }, []);

  const fetchGames = async () => {
    try {
      const response = await axios.get(`${API}/games`);
      setGames(response.data);
    } catch (error) {

      console.error('Failed to fetch games:');
    }
  };

  const createGame = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await axios.post(`${API}/games/create`, { name: gameName });
      onGameSelect(response.data.id);
    } catch (error) {

      console.error('Failed to create game:');
      alert('Failed to create game');
    }
    setLoading(false);
  };

  const joinGame = async (gameId) => {
    try {
      await axios.post(`${API}/games/join`, { game_id: gameId });
      onGameSelect(gameId);
    } catch (error) {

      console.error('Failed to join game:');
      alert('Failed to join game');
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">TagEm</h1>
        <p className="text-gray-600">Local demo · Simulated tags and locations</p>
      </div>

      <div className="flex justify-center mb-6 space-x-4">
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
        >
          Create Game
        </button>
      </div>

      {showCreateForm && (
        <form onSubmit={createGame} className="max-w-md mx-auto mb-8 p-4 bg-gray-50 rounded-lg">
          <h3 className="text-lg font-bold mb-4">Create New Game</h3>
          <input
            type="text"
            value={gameName}
            onChange={(e) => setGameName(e.target.value)}
            placeholder="Game name"
            className="w-full px-3 py-2 border border-gray-300 rounded-md mb-4"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded"
          >
            {loading ? 'Creating...' : 'Create Game'}
          </button>
        </form>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {games.map((game) => (
          <div key={game.id} className="bg-white p-4 rounded-lg shadow-md">
            <h3 className="text-lg font-bold mb-2">{game.name}</h3>
            <p className="text-gray-600 mb-2">Players: {game.players.length}</p>
            <p className="text-gray-600 mb-4">Status: {game.game_state}</p>
            <button
              onClick={() => joinGame(game.id)}
              className="w-full bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
            >
              Join Game
            </button>
          </div>
        ))}
      </div>

      {games.length === 0 && (
        <div className="text-center text-gray-500 mt-8">
          <p>No games available. Create one to get started!</p>
        </div>
      )}
    </div>
  );
};

const GameView = ({ gameId, onBackToLobby }) => {
  const [gameData, setGameData] = useState(null);
  const [pendingTags, setPendingTags] = useState([]);

  const [location] = useState(() => ({latitude: 0.01 + Math.random()/100, longitude: 0.01 + Math.random()/100}));
  const { user } = useAuth();

  useEffect(() => {
    fetchGameData();
    fetchPendingTags();
    updateLocation(location);

    // Poll for updates every 5 seconds
    const interval = setInterval(() => {
      fetchGameData();
      fetchPendingTags();
    }, 5000);

    return () => clearInterval(interval);
  }, [gameId]);

  const updateLocation = async (locationData) => {
    try {
      await axios.post(`${API}/location/update`, locationData);
    } catch (error) {

      console.error('Failed to update location:');
    }
  };

  const fetchGameData = async () => {
    try {
      const response = await axios.get(`${API}/games/${gameId}`);
      setGameData(response.data);
    } catch (error) {

      console.error('Failed to fetch game data:');
    }
  };

  const fetchPendingTags = async () => {
    try {
      const response = await axios.get(`${API}/tags/pending`);
      setPendingTags(response.data.filter(tag => tag.game_id === gameId));
    } catch (error) {

      console.error('Failed to fetch pending tags:');
    }
  };

  const startGame = async () => {
    try {
      await axios.post(`${API}/games/${gameId}/start`);
      fetchGameData();
    } catch (error) {

      console.error('Failed to start game:');
      alert('Failed to start game');
    }
  };

  const handlePhotoCapture = async (photoData) => {
    if (!location || !gameData?.my_target) {
      alert('Location or target not available');
      return;
    }

    try {
      await axios.post(`${API}/tags/create`, {
        game_id: gameId,
        target_id: gameData.my_target.id,
        photo_data: photoData,
        latitude: location.latitude,
        longitude: location.longitude
      });


      alert('Demo tag submitted! Waiting for confirmation.');
      fetchGameData();
    } catch (error) {

      console.error('Failed to submit photo tag:');
      alert('Failed to submit photo tag');
    }
  };

  const confirmTag = async (tagId, status) => {
    try {
      await axios.post(`${API}/tags/confirm`, {
        tag_id: tagId,
        status: status
      });

      fetchPendingTags();
      fetchGameData();

      if (status === 'confirmed') {
        alert('Tag confirmed! You have been eliminated.');
      }
    } catch (error) {

      console.error('Failed to confirm tag:');
      alert('Failed to confirm tag');
    }
  };

  if (!gameData) {
    return <div className="flex justify-center items-center h-64">Loading...</div>;
  }

  const { game, player_names, my_target } = gameData;
  const isCreator = game.creator_id === user.id;
  const isEliminated = game.eliminated_players.includes(user.id);

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="mb-6">
        <button
          onClick={onBackToLobby}
          className="bg-gray-500 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded mb-4"
        >
          ← Back to Lobby
        </button>

        <h1 className="text-3xl font-bold mb-2">{game.name}</h1>
        <p className="text-gray-600">Status: {game.game_state}</p>
        {game.winner_id && (
          <p className="text-green-600 font-bold">
            Winner: {player_names[game.winner_id]}
          </p>
        )}
      </div>

      {game.game_state === 'waiting' && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <h2 className="text-lg font-bold mb-2">Waiting for players...</h2>
          <p className="mb-4">Players in game: {game.players.length}</p>
          <div className="mb-4">
            {game.players.map(playerId => (
              <span key={playerId} className="inline-block bg-blue-100 text-blue-800 px-2 py-1 rounded mr-2 mb-2">
                {player_names[playerId]}
              </span>
            ))}
          </div>

          {isCreator && game.players.length >= 2 && (
            <button
              onClick={startGame}
              className="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded"
            >
              Start Game
            </button>
          )}

          {game.players.length < 2 && (
            <p className="text-gray-600">Need at least 2 players to start</p>
          )}
        </div>
      )}

      {game.game_state === 'active' && !isEliminated && my_target && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <h2 className="text-lg font-bold mb-2">Your Target</h2>
          <p className="text-xl font-bold text-blue-600 mb-4">{my_target.name}</p>
          <p className="text-gray-600 mb-4">Send a simulated tag for the other player to confirm.</p>

          <button
            onClick={() => handlePhotoCapture("demo-tag")}
            className="bg-red-500 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-lg"
          >
            Send demo tag
          </button>
        </div>
      )}

      {isEliminated && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <h2 className="text-lg font-bold text-red-600">You've been eliminated!</h2>
          <p className="text-gray-600">Watch the remaining players battle it out.</p>
        </div>
      )}

      {pendingTags.length > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-6">
          <h2 className="text-lg font-bold mb-4">Tags to Review</h2>
          {pendingTags.map((tag) => (
            <div key={tag.id} className="border border-gray-300 rounded-lg p-4 mb-4">
              <p className="font-bold mb-2">{tag.tagger_name} tagged you!</p>
              <p className="font-semibold">Synthetic tag card</p>
              <div className="flex space-x-2">
                <button
                  onClick={() => confirmTag(tag.id, 'confirmed')}
                  className="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded"
                >
                  Confirm
                </button>
                <button
                  onClick={() => confirmTag(tag.id, 'disputed')}
                  className="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded"
                >
                  Dispute
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-lg shadow-md p-4">
        <h2 className="text-lg font-bold mb-4">Game Status</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <h3 className="font-bold mb-2">Active Players</h3>
            {game.players.filter(p => !game.eliminated_players.includes(p)).map(playerId => (
              <div key={playerId} className="flex items-center mb-1">
                <span className="w-3 h-3 bg-green-500 rounded-full mr-2"></span>
                {player_names[playerId]}
              </div>
            ))}
          </div>

          <div>
            <h3 className="font-bold mb-2">Eliminated Players</h3>
            {game.eliminated_players.map(playerId => (
              <div key={playerId} className="flex items-center mb-1">
                <span className="w-3 h-3 bg-red-500 rounded-full mr-2"></span>
                {player_names[playerId]}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// Main App Component
const AppContent = () => {
  const [authMode, setAuthMode] = useState('signup');
  const [currentGameId, setCurrentGameId] = useState(null);
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <p className="text-center text-gray-700">Local demo · Use a fictional name, an @example.com email and a throwaway password (8–72 characters).</p>
          {authMode === 'login' ? (
            <LoginForm onSwitchToSignup={() => setAuthMode('signup')} />
          ) : (
            <SignupForm onSwitchToLogin={() => setAuthMode('login')} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold">TagEm</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-gray-700">Welcome, {user.name}!</span>
              <button
                onClick={() => {setCurrentGameId(null); logout();}}
                className="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-4 py-8">
        {currentGameId ? (
          <GameView
            gameId={currentGameId}
            onBackToLobby={() => setCurrentGameId(null)}
          />
        ) : (
          <GameLobby onGameSelect={setCurrentGameId} />
        )}
      </main>
    </div>
  );
};

const App = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;
