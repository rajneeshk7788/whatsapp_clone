import { create } from 'zustand';
import io, { Socket } from 'socket.io-client';

const API_URL = 'http://localhost:8000';

export interface CallPeer {
  id: number;
  displayName: string;
  avatar?: string;
}

export type CallStatus = 'idle' | 'calling' | 'incoming' | 'connected';

interface CallState {
  status: CallStatus;
  peer: CallPeer | null;
  callType: 'voice' | 'video';
  channelName: string | null;
  muted: boolean;
  videoOff: boolean;
  speaker: boolean;
  duration: number;
  
  socket: Socket | null;
  
  initSocket: (token: string) => void;
  setStatus: (status: CallStatus) => void;
  setPeer: (peer: CallPeer | null) => void;
  setCallType: (type: 'voice' | 'video') => void;
  setMuted: (muted: boolean) => void;
  setSpeaker: (speaker: boolean) => void;
  setDuration: (duration: number | ((prev: number) => number)) => void;
  
  startCall: (peerId: number, peerName: string, peerAvatar: string, type: 'voice' | 'video', myName: string) => void;
  receiveCall: (callerId: number, callerName: string, callerAvatar: string, type: 'voice' | 'video', channelName: string) => void;
  acceptCall: () => void;
  rejectCall: () => void;
  hangupCall: () => void;
  resetCall: () => void;
}

export const useCallStore = create<CallState>((set, get) => ({
  status: 'idle',
  peer: null,
  callType: 'video',
  channelName: null,
  muted: false,
  videoOff: false,
  speaker: true,
  duration: 0,
  socket: null,

  initSocket: (token) => {
    if (get().socket) return;
    
    // Connect to FastAPI Socket.IO server
    const socket = io(API_URL, {
      auth: { token },
      transports: ['websocket']
    });

    socket.on('connect', () => {
      console.log('Call Socket connected successfully!');
    });

    socket.on('call:incoming', (data) => {
      console.log('Socket call incoming:', data);
      get().receiveCall(
        data.callerId,
        data.callerName,
        data.callerAvatar || '',
        data.callType,
        data.channelName
      );
    });

    socket.on('call:accepted', (data) => {
      console.log('Socket call accepted by remote user');
      set({ status: 'connected', channelName: data.channelName });
    });

    socket.on('call:rejected', (data) => {
      console.log('Socket call rejected:', data.reason);
      get().resetCall();
    });

    socket.on('call:hungup', () => {
      console.log('Socket call hung up by peer');
      get().resetCall();
    });

    set({ socket });
  },

  setStatus: (status) => set({ status }),
  setPeer: (peer) => set({ peer }),
  setCallType: (callType) => set({ callType }),
  setMuted: (muted) => set({ muted }),
  setSpeaker: (speaker) => set({ speaker }),
  setDuration: (duration) => set((state) => ({ 
    duration: typeof duration === 'function' ? duration(state.duration) : duration 
  })),

  startCall: (peerId, peerName, peerAvatar, type, myName) => {
    set({
      status: 'calling',
      peer: { id: peerId, displayName: peerName, avatar: peerAvatar },
      callType: type,
      duration: 0,
      muted: false,
      videoOff: false,
      speaker: true,
    });

    const socket = get().socket;
    if (socket) {
      socket.emit('call:request', {
        calleeId: peerId,
        callerName: myName,
        callerAvatar: '',
        callType: type,
      });
    }
  },

  receiveCall: (callerId, callerName, callerAvatar, type, channelName) => {
    set({
      status: 'incoming',
      peer: { id: callerId, displayName: callerName, avatar: callerAvatar },
      callType: type,
      channelName,
      duration: 0,
      muted: false,
      videoOff: false,
      speaker: true,
    });
  },

  acceptCall: () => {
    const { peer, channelName, socket } = get();
    if (!peer || !channelName || !socket) return;

    set({ status: 'connected' });
    socket.emit('call:accept', {
      callerId: peer.id,
      channelName,
    });
  },

  rejectCall: () => {
    const { peer, socket } = get();
    if (peer && socket) {
      socket.emit('call:reject', {
        callerId: peer.id,
      });
    }
    get().resetCall();
  },

  hangupCall: () => {
    const { peer, socket } = get();
    if (peer && socket) {
      socket.emit('call:hangup', {
        peerId: peer.id,
      });
    }
    get().resetCall();
  },

  resetCall: () => {
    set({
      status: 'idle',
      peer: null,
      channelName: null,
      muted: false,
      videoOff: false,
      speaker: true,
      duration: 0,
    });
  },
}));
