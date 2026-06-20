import { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import ChatList from '../components/ChatList';
import ChatWindow from '../components/ChatWindow';
import api from '../services/api';

function Dashboard() {
  const { user, logout, updateAvatar } = useAuth();
  const [selectedUser, setSelectedUser] = useState(null);
  const fileInputRef = useRef(null);

  const handleAvatarClick = () => {
    fileInputRef.current.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('avatar', file);

    try {
      const { data } = await api.put('/users/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateAvatar(data.avatar);
      e.target.value = '';
    } catch (error) {
      console.error('Error al subir avatar', error);
      alert('No se pudo actualizar la foto de perfil');
    }
  };

  const avatarUrl = user?.avatar
    ? `http://localhost:4000/uploads/avatars/${user.avatar}`
    : `http://localhost:4000/uploads/avatars/default.png`;

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="user-info">
          <img
            src={avatarUrl}
            alt="avatar"
            className="avatar"
            onClick={handleAvatarClick}
            title="Cambiar foto de perfil"
          />
          <span>{user.username}</span>
        </div>
        <input
          type="file"
          ref={fileInputRef}
          style={{ display: 'none' }}
          accept="image/*"
          onChange={handleFileChange}
        />
        <button onClick={logout} className="btn-logout">Cerrar sesión</button>
      </header>
      <div className="dashboard-main">
        <ChatList selectedUser={selectedUser} onSelectUser={setSelectedUser} />
        {selectedUser ? (
          <ChatWindow currentUser={user} otherUser={selectedUser} />
        ) : (
          <div className="no-chat">
            <p>Seleccioná un contacto para comenzar a chatear</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Dashboard;