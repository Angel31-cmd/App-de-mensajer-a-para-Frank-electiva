// client/src/context/SocketContext.jsx
import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext();

export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    // Solo conectamos si hay token y usuario
    if (token && user) {
      const newSocket = io('http://localhost:4000', {
        auth: { token },
      });

      newSocket.on('connect', () => {
        console.log('Socket conectado');
      });

      setSocket(newSocket);

      // Limpiar al desmontar o cuando cambie token/user
      return () => {
        newSocket.close();
      };
    }
  }, [token, user]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);