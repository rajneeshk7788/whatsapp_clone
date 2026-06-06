import { create } from 'zustand';

export interface ChatThread {
  chat_id: number;
  name: string;
  avatar: string;
  type: 'one_to_one' | 'group';
  status?: string;
  last_message: string;
  updated_at: string;
  recipient_id?: number;
}

export interface ChatMessage {
  id: number;
  chat_id: number;
  sender_id: number;
  sender_name: string;
  message_text: string | null;
  media_url?: string | null;
  media_type?: string | null;
  reactions: Record<string, string>;
  reply_to_id?: number | null;
  is_deleted: boolean;
  created_at: string;
}

interface ChatState {
  chats: ChatThread[];
  activeMessages: ChatMessage[];
  typingUsers: Record<number, boolean>;
  
  setChats: (chats: ChatThread[]) => void;
  setActiveMessages: (messages: ChatMessage[]) => void;
  addMessage: (msg: ChatMessage) => void;
  updateMessageReactions: (messageId: number, reactions: Record<string, string>) => void;
  deleteMessage: (messageId: number) => void;
  setTyping: (userId: number, isTyping: boolean) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  chats: [],
  activeMessages: [],
  typingUsers: {},
  
  setChats: (chats) => set({ chats }),
  
  setActiveMessages: (activeMessages) => set({ activeMessages }),
  
  addMessage: (msg) => set((state) => {
    // Avoid duplicates
    if (state.activeMessages.some((m) => m.id === msg.id)) {
      return state;
    }
    
    // Update matching last_message in chat thread list as well
    const updatedChats = state.chats.map((c) => {
      if (c.chat_id === msg.chat_id) {
        return {
          ...c,
          last_message: msg.media_type === 'image' ? '📷 Photo' : (msg.message_text || 'Attachment'),
          updated_at: msg.created_at
        };
      }
      return c;
    });
    
    return {
      activeMessages: [...state.activeMessages, msg],
      chats: updatedChats
    };
  }),

  updateMessageReactions: (messageId, reactions) => set((state) => ({
    activeMessages: state.activeMessages.map((m) => 
      m.id === messageId ? { ...m, reactions } : m
    )
  })),

  deleteMessage: (messageId) => set((state) => ({
    activeMessages: state.activeMessages.map((m) => 
      m.id === messageId ? { ...m, is_deleted: true, message_text: "This message was deleted." } : m
    )
  })),

  setTyping: (userId, isTyping) => set((state) => ({
    typingUsers: { ...state.typingUsers, [userId]: isTyping }
  })),
}));
