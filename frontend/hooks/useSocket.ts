'use client';

import { useEffect, useRef, useState } from 'react';
import { Socket } from 'socket.io-client';
import { getSocket, disconnectSocket } from '@/lib/socket';

interface Message {
  id: number;
  content: string;
  type: string;
  senderId: number;
  conversationId: number;
  createdAt: string;
  sender: { id: number; username: string; displayName: string | null };
}

interface TypingUser {
  userId: number;
  username: string;
  conversationId: number;
}

export const useSocket = (conversationId?: number) => {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<number[]>([]);

  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));

    socket.on('message:new', (message: Message) => {
      if (!conversationId || message.conversationId === conversationId) {
        setMessages((prev) => [...prev, message]);
      }
    });

    socket.on('typing:start', (data: TypingUser) => {
      if (!conversationId || data.conversationId === conversationId) {
        setTypingUsers((prev) => {
          if (prev.find((u) => u.userId === data.userId)) return prev;
          return [...prev, data];
        });
      }
    });

    socket.on('typing:stop', (data: { userId: number; conversationId: number }) => {
      setTypingUsers((prev) => prev.filter((u) => u.userId !== data.userId));
    });

    socket.on('user:online', ({ userId }: { userId: number }) => {
      setOnlineUsers((prev) => [...new Set([...prev, userId])]);
    });

    socket.on('user:offline', ({ userId }: { userId: number }) => {
      setOnlineUsers((prev) => prev.filter((id) => id !== userId));
    });

    if (!socket.connected) socket.connect();

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('message:new');
      socket.off('typing:start');
      socket.off('typing:stop');
      socket.off('user:online');
      socket.off('user:offline');
    };
  }, [conversationId]);

  useEffect(() => {
    if (conversationId && isConnected) {
      socketRef.current?.emit('conversation:join', conversationId);
      return () => {
        socketRef.current?.emit('conversation:leave', conversationId);
      };
    }
  }, [conversationId, isConnected]);

  const sendMessage = (content: string, convId: number) => {
    socketRef.current?.emit('message:send', { conversationId: convId, content });
  };

  const startTyping = (convId: number) => {
    socketRef.current?.emit('typing:start', convId);
  };

  const stopTyping = (convId: number) => {
    socketRef.current?.emit('typing:stop', convId);
  };

  const addMessages = (msgs: Message[]) => {
    setMessages(msgs);
  };

  return {
    isConnected,
    messages,
    typingUsers,
    onlineUsers,
    sendMessage,
    startTyping,
    stopTyping,
    addMessages,
  };
};
