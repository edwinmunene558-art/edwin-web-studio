import { useEffect, useRef, useState } from 'react';

export interface PeerPresence {
  clientId: string;
  userName: string;
  userColor: string;
  activeTab: string;
}

export interface RoomComment {
  id: string;
  author: string;
  text: string;
  target: string;
  timestamp: string;
}

export interface MilestoneBroadcastEvent {
  id: string;
  message: string;
  timestamp: string;
}

export function useCollaborationRoom(roomId: string, userName: string, activeTab: string) {
  const [connected, setConnected] = useState(false);
  const [peers, setPeers] = useState<PeerPresence[]>([]);
  const [comments, setComments] = useState<RoomComment[]>([]);
  const [events, setEvents] = useState<MilestoneBroadcastEvent[]>([]);
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!roomId) return;
    let isDisposed = false;

    const connect = () => {
      if (isDisposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws?room=${encodeURIComponent(roomId)}&name=${encodeURIComponent(userName || 'Creator')}&color=%2306B6D4`;
      const ws = new WebSocket(url);
      socketRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'room:init') {
            setPeers(msg.peers ?? []);
            setComments(msg.comments ?? []);
            setEvents(msg.milestoneActivity ?? []);
          } else if (msg.type === 'presence:joined') {
            setPeers((prev) =>
              prev.some((p) => p.clientId === msg.peer.clientId) ? prev : [...prev, msg.peer]
            );
          } else if (msg.type === 'presence:updated') {
            setPeers((prev) =>
              prev.map((p) => (p.clientId === msg.clientId ? { ...p, activeTab: msg.activeTab } : p))
            );
          } else if (msg.type === 'presence:left') {
            setPeers((prev) => prev.filter((p) => p.clientId !== msg.clientId));
          } else if (msg.type === 'comment:created') {
            setComments((prev) =>
              prev.some((c) => c.id === msg.comment.id) ? prev : [...prev, msg.comment]
            );
          } else if (msg.type === 'milestone:broadcast') {
            setEvents((prev) =>
              prev.some((e) => e.id === msg.event.id) ? prev : [...prev, msg.event]
            );
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!isDisposed) {
          reconnectTimerRef.current = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();

    return () => {
      isDisposed = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      socketRef.current?.close();
    };
  }, [roomId, userName]);

  useEffect(() => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'presence:tab', activeTab }));
    }
  }, [activeTab]);

  const sendComment = (text: string, target: string) => {
    if (!text.trim() || socketRef.current?.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'comment:create',
        id: crypto.randomUUID(),
        text: text.trim(),
        target,
      })
    );
  };

  const broadcastMilestoneEvent = (message: string) => {
    if (!message.trim() || socketRef.current?.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'milestone:event',
        id: crypto.randomUUID(),
        message: message.trim(),
      })
    );
  };

  return { connected, peers, comments, events, sendComment, broadcastMilestoneEvent };
}
