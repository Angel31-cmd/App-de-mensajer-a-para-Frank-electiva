import { useState, useEffect, useRef } from 'react';
import { useSocket } from '../context/SocketContext';
import api from '../services/api';

function ChatWindow({ currentUser, otherUser }) {
  const socket = useSocket();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);

  // Cargar historial
  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const { data } = await api.get(`/messages/${otherUser.id}`);
        setMessages(data);
      } catch (err) {
        console.error('Error cargando mensajes', err);
      }
    };
    fetchMessages();
  }, [otherUser.id]);

  // Escuchar mensajes nuevos
  useEffect(() => {
    if (!socket) return;
    const handleNewMessage = (msg) => {
      if (
        (msg.sender_id === currentUser.id && msg.receiver_id === otherUser.id) ||
        (msg.sender_id === otherUser.id && msg.receiver_id === currentUser.id)
      ) {
        setMessages((prev) => [...prev, msg]);
      }
    };
    socket.on('private_message', handleNewMessage);
    return () => socket.off('private_message', handleNewMessage);
  }, [socket, currentUser.id, otherUser.id]);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (e) => {
    e.preventDefault();
    if (!input.trim() || !socket) return;
    socket.emit('private_message', { to: otherUser.id, content: input });
    setInput('');
  };

  return (
    <div className="chat-window">
      <div className="chat-header">
        <img src={`http://localhost:4000/uploads/avatars/${otherUser.avatar || 'default.png'}`} alt="avatar" className="avatar-small" />
        <h3>{otherUser.username}</h3>
      </div>
      <div className="messages-container">
        {messages.length === 0 ? (
          <p className="no-messages">No hay mensajes aún. ¡Decí hola!</p>
        ) : (
          messages.map((msg, i) => (
            <div
              key={i}
              className={`message ${msg.sender_id === currentUser.id ? 'sent' : 'received'}`}
            >
              <p>{msg.content}</p>
              <span className="time">
                {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>
      <form onSubmit={sendMessage} className="message-form">
        <input
          type="text"
          placeholder="Escribí un mensaje..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit">Enviar</button>
      </form>
    </div>
  );
}

export default ChatWindow;