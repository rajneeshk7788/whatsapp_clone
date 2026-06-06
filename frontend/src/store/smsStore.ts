import { create } from 'zustand';

export interface VirtualNumberInfo {
  id: number;
  phone_number: string;
  country: string;
  expires_at: string;
}

export interface SMSThreadItem {
  virtual_number: string;
  peer_number: string;
  last_message: string;
  direction: 'inbound' | 'outbound';
  created_at: string;
  status: string;
}

export interface SMSHistoryLog {
  id: number;
  sender: string;
  recipient: string;
  message_text: string;
  direction: 'inbound' | 'outbound';
  created_at: string;
  status: string;
}

interface SMSState {
  myNumbers: VirtualNumberInfo[];
  smsThreads: SMSThreadItem[];
  activeSmsLogs: SMSHistoryLog[];
  selectedNumber: string | null;
  
  setMyNumbers: (numbers: VirtualNumberInfo[]) => void;
  setSmsThreads: (threads: SMSThreadItem[]) => void;
  setActiveSmsLogs: (logs: SMSHistoryLog[]) => void;
  setSelectedNumber: (num: string | null) => void;
  addSMSLog: (log: SMSHistoryLog) => void;
}

export const useSMSStore = create<SMSState>((set) => ({
  myNumbers: [],
  smsThreads: [],
  activeSmsLogs: [],
  selectedNumber: null,
  
  setMyNumbers: (myNumbers) => set({ myNumbers }),
  
  setSmsThreads: (smsThreads) => set({ smsThreads }),
  
  setActiveSmsLogs: (activeSmsLogs) => set({ activeSmsLogs }),
  
  setSelectedNumber: (selectedNumber) => set({ selectedNumber }),
  
  addSMSLog: (log) => set((state) => {
    // Avoid duplicate insertions
    if (state.activeSmsLogs.some((l) => l.id === log.id)) {
      return state;
    }
    
    // Update matching threads lists
    const peer = log.direction === 'outbound' ? log.recipient : log.sender;
    const threadKey = `${log.direction === 'outbound' ? log.sender : log.recipient}:${peer}`;
    
    // Check if thread exists
    const threadExists = state.smsThreads.some(
      (t) => t.virtual_number === log.recipient || t.virtual_number === log.sender
    );
    
    let updatedThreads = [...state.smsThreads];
    if (threadExists) {
      updatedThreads = state.smsThreads.map((t) => {
        if ((t.virtual_number === log.recipient && t.peer_number === log.sender) ||
            (t.virtual_number === log.sender && t.peer_number === log.recipient)) {
          return {
            ...t,
            last_message: log.message_text,
            created_at: log.created_at,
            direction: log.direction
          };
        }
        return t;
      });
    } else {
      updatedThreads.unshift({
        virtual_number: log.direction === 'outbound' ? log.sender : log.recipient,
        peer_number: peer,
        last_message: log.message_text,
        direction: log.direction,
        created_at: log.created_at,
        status: log.status
      });
    }

    return {
      activeSmsLogs: [...state.activeSmsLogs, log],
      smsThreads: updatedThreads
    };
  }),
}));
