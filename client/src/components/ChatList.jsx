import { useState, useEffect } from 'react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';

function ChatList({ selectedUser, onSelectUser }) {
  const { user: currentUser } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [onlineStatus, setOnlineStatus] = useState({});
  const socket = useSocket();

  // Cargar conversaciones
  const fetchConversations = async () => {
    try {
      const { data } = await api.get('/conversations');
      setConversations(data);
    } catch (err) {
      console.error('Error al obtener conversaciones', err);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  // Búsqueda de usuarios
  useEffect(() => {
    if (searchTerm.trim().length < 2) {
      setSearchResults([]);
      setShowResults(false);
      return;
    }
    const delaySearch = setTimeout(async () => {
      try {
        const { data } = await api.get(`/users/search?q=${searchTerm}`);
        setSearchResults(data);
        setShowResults(true);
      } catch (err) {
        console.error('Error en búsqueda', err);
      }
    }, 300);
    return () => clearTimeout(delaySearch);
  }, [searchTerm]);

  // Estado de conexión
  useEffect(() => {
    if (!socket) return;

    const handleOnlineUsers = (onlineIds) => {
      const status = {};
      onlineIds.forEach(id => status[id] = 'online');
      setOnlineStatus(status);
    };

    const handleStatusChange = ({ userId, status }) => {
      setOnlineStatus(prev => ({ ...prev, [userId]: status }));
    };

    socket.on('online_users', handleOnlineUsers);
    socket.on('user_status', handleStatusChange);

    return () => {
      socket.off('online_users', handleOnlineUsers);
      socket.off('user_status', handleStatusChange);
    };
  }, [socket]);

  // Nuevo mensaje entrante: agregar conversación si no existe (evitando duplicado del propio usuario)
  useEffect(() => {
    if (!socket) return;
    const handleNewMessage = (msg) => {
      // Ignorar mensajes propios para no crear un chat con uno mismo
      if (msg.sender_id === currentUser.id) return;

      const otherId = msg.sender_id;
      setConversations(prev => {
        const exists = prev.find(c => c.id === otherId);
        if (exists) {
          return prev.map(c => c.id === otherId ? {
            ...c,
            last_message: msg.content,
            last_time: msg.created_at,
            last_sender_id: msg.sender_id
          } : c);
        } else {
          return [{
            id: otherId,
            username: msg.sender_name || 'Desconocido',
            avatar: msg.sender_avatar || 'default.png',
            last_message: msg.content,
            last_time: msg.created_at,
            last_sender_id: msg.sender_id
          }, ...prev];
        }
      });
    };
    socket.on('private_message', handleNewMessage);
    return () => socket.off('private_message', handleNewMessage);
  }, [socket, currentUser.id]);

  const handleSelectSearchUser = (user) => {
    onSelectUser(user);
    setSearchTerm('');
    setShowResults(false);
    if (!conversations.find(c => c.id === user.id)) {
      setConversations(prev => [{
        id: user.id,
        username: user.username,
        avatar: user.avatar,
        last_message: null,
        last_time: null,
        last_sender_id: null
      }, ...prev]);
    }
  };

  return (
    <div className="chat-list">
      <h3>Chats</h3>

      {/* Barra de búsqueda para nuevo chat */}
      <div className="search-box">
        <input
          type="text"
          placeholder="Buscar o empezar nuevo chat"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onFocus={() => searchResults.length > 0 && setShowResults(true)}
          onBlur={() => setTimeout(() => setShowResults(false), 200)}
        />
        {showResults && (
          <ul className="search-results">
            {searchResults.map(user => (
              <li key={user.id} onMouseDown={() => handleSelectSearchUser(user)}>
                <img src={`http://localhost:4000/uploads/avatars/${user.avatar || 'default.png'}`} className="avatar-small" />
                <span>{user.username}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Lista de conversaciones */}
      <ul className="conversation-list">
        {conversations.map((conv) => (
          <li
            key={conv.id}
            className={`chat-item ${selectedUser?.id === conv.id ? 'active' : ''}`}
            onClick={() => onSelectUser(conv)}
          >
            <img src={`http://localhost:4000/uploads/avatars/${conv.avatar || 'default.png'}`} className="avatar-small" />
            <div className="chat-item-info">
              <div className="chat-item-name">
                <span>{conv.username}</span>
                <span className={`status-dot ${onlineStatus[conv.id] === 'online' ? 'online' : 'offline'}`} />
              </div>
              <div className="chat-item-last-msg">
                {conv.last_message ? (
                  <span className="last-message">{conv.last_message}</span>
                ) : (
                  <span className="no-messages">Iniciá una conversación</span>
                )}
                {conv.last_time && (
                  <span className="last-time">
                    {new Date(conv.last_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ChatList;