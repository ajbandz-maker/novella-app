import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Evolution thresholds (cumulative XP)
export const EVOLUTION_THRESHOLDS = [0, 250, 750, 1750, 3250] as const;

// Types
export interface Book {
  id: string;
  title: string;
  author: string;
  pageCount: number;
  coverUrl: string;
  currentPage: number;
  status: 'reading' | 'finished' | 'want-to-read';
  dateAdded: number;
  dateFinished?: number;
  rating?: number; // 1-5 stars
  review?: string;
}

export interface ReadingSession {
  id: string;
  bookId: string;
  startTime: number;
  endTime?: number;
  minutesRead: number;
  pagesRead: number;
  xpEarned: number;
}

interface NovellaState {
  // XP and Evolution
  totalXP: number;
  evolutionStage: 1 | 2 | 3 | 4 | 5;
  canEvolve: boolean;

  // Library
  books: Book[];
  currentBookId: string | null;

  // Sessions
  sessions: ReadingSession[];
  activeSession: ReadingSession | null;

  // Focus mode
  isFocusMode: boolean;
  focusTimerMinutes: number;
  focusStartTime: number | null;

  // Hydration
  isHydrated: boolean;

  // Actions
  addXP: (minutes: number, pages: number) => number;
  evolve: () => void;
  checkEvolution: () => void;

  addBook: (book: Omit<Book, 'id' | 'currentPage' | 'status' | 'dateAdded'>) => void;
  updateBook: (id: string, updates: Partial<Book>) => void;
  setCurrentBook: (id: string | null) => void;
  finishBook: (id: string) => void;
  removeBook: (id: string) => void;

  startFocusSession: (timerMinutes?: number) => void;
  endFocusSession: (pagesRead: number) => void;
  pauseFocusSession: () => void;

  // Debug actions
  debugForceEvolve: () => void;
  debugSetStage: (stage: 1 | 2 | 3 | 4 | 5) => void;
  debugAddXP: (amount: number) => void;
  debugReset: () => void;

  hydrate: () => Promise<void>;
  persist: () => Promise<void>;
}

const STORAGE_KEY = 'novella-store';

export const useNovellaStore = create<NovellaState>((set, get) => ({
  // Initial state
  totalXP: 0,
  evolutionStage: 1,
  canEvolve: false,

  books: [],
  currentBookId: null,

  sessions: [],
  activeSession: null,

  isFocusMode: false,
  focusTimerMinutes: 30,
  focusStartTime: null,

  isHydrated: false,

  // Actions
  addXP: (minutes: number, pages: number) => {
    const xpEarned = (minutes * 5) + (pages * 15);
    set((state) => {
      const newTotalXP = state.totalXP + xpEarned;
      let canEvolve = false;
      if (state.evolutionStage < 5) {
        const nextThresholdIndex = state.evolutionStage as 1 | 2 | 3 | 4;
        const nextThreshold = EVOLUTION_THRESHOLDS[nextThresholdIndex];
        canEvolve = newTotalXP >= nextThreshold;
      }

      return {
        totalXP: newTotalXP,
        canEvolve,
      };
    });
    get().persist();
    return xpEarned;
  },

  evolve: () => {
    set((state) => {
      if (!state.canEvolve || state.evolutionStage >= 5) return state;
      return {
        evolutionStage: (state.evolutionStage + 1) as 1 | 2 | 3 | 4 | 5,
        canEvolve: false,
      };
    });
    get().checkEvolution();
    get().persist();
  },

  checkEvolution: () => {
    set((state) => {
      if (state.evolutionStage >= 5) return { canEvolve: false };
      const nextThresholdIndex = state.evolutionStage as 0 | 1 | 2 | 3 | 4;
      const nextThreshold = EVOLUTION_THRESHOLDS[nextThresholdIndex];
      const canEvolve = state.totalXP >= nextThreshold;
      return { canEvolve };
    });
  },

  addBook: (book) => {
    const newBook: Book = {
      ...book,
      id: `book-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      currentPage: 0,
      status: 'reading',
      dateAdded: Date.now(),
    };
    set((state) => ({
      books: [...state.books, newBook],
    }));
    get().persist();
  },

  updateBook: (id, updates) => {
    set((state) => ({
      books: state.books.map((book) =>
        book.id === id ? { ...book, ...updates } : book
      ),
    }));
    get().persist();
  },

  setCurrentBook: (id) => {
    set({ currentBookId: id });
    get().persist();
  },

  finishBook: (id) => {
    set((state) => ({
      books: state.books.map((book) =>
        book.id === id
          ? { ...book, status: 'finished', dateFinished: Date.now() }
          : book
      ),
    }));
    get().persist();
  },

  removeBook: (id) => {
    set((state) => ({
      books: state.books.filter((book) => book.id !== id),
      currentBookId: state.currentBookId === id ? null : state.currentBookId,
    }));
    get().persist();
  },

  startFocusSession: (timerMinutes) => {
    const state = get();
    const session: ReadingSession = {
      id: `session-${Date.now()}`,
      bookId: state.currentBookId || '',
      startTime: Date.now(),
      minutesRead: 0,
      pagesRead: 0,
      xpEarned: 0,
    };

    set({
      activeSession: session,
      isFocusMode: true,
      focusStartTime: Date.now(),
      ...(timerMinutes ? { focusTimerMinutes: timerMinutes } : {}),
    });
  },

  endFocusSession: (pagesRead: number) => {
    const state = get();
    if (!state.activeSession) return;

    const endTime = Date.now();
    const minutesRead = Math.floor((endTime - state.activeSession.startTime) / 60000);
    const xpEarned = state.addXP(minutesRead, pagesRead);

    const completedSession: ReadingSession = {
      ...state.activeSession,
      endTime,
      minutesRead,
      pagesRead,
      xpEarned,
    };

    set((state) => ({
      sessions: [...state.sessions, completedSession],
      activeSession: null,
      isFocusMode: false,
      focusStartTime: null,
    }));

    // Update current book page count
    if (state.currentBookId) {
      const currentBook = state.books.find((b) => b.id === state.currentBookId);
      if (currentBook) {
        get().updateBook(state.currentBookId, {
          currentPage: currentBook.currentPage + pagesRead,
        });
      }
    }

    get().persist();
  },

  pauseFocusSession: () => {
    set({
      isFocusMode: false,
    });
  },

  // Debug actions
  debugForceEvolve: () => {
    set((state) => {
      if (state.evolutionStage >= 5) return state;
      const nextStage = (state.evolutionStage + 1) as 1 | 2 | 3 | 4 | 5;
      const nextThreshold = EVOLUTION_THRESHOLDS[state.evolutionStage as 1 | 2 | 3 | 4];
      return {
        evolutionStage: nextStage,
        totalXP: nextThreshold,
        canEvolve: false,
      };
    });
    get().persist();
  },

  debugSetStage: (stage: 1 | 2 | 3 | 4 | 5) => {
    const xpForStage = stage > 1 ? EVOLUTION_THRESHOLDS[(stage - 1) as 1 | 2 | 3 | 4] : 0;
    set({
      evolutionStage: stage,
      totalXP: xpForStage,
      canEvolve: false,
    });
    get().persist();
  },

  debugAddXP: (amount: number) => {
    set((state) => {
      const newTotalXP = state.totalXP + amount;
      let canEvolve = false;
      if (state.evolutionStage < 5) {
        const nextThreshold = EVOLUTION_THRESHOLDS[state.evolutionStage as 1 | 2 | 3 | 4];
        canEvolve = newTotalXP >= nextThreshold;
      }
      return { totalXP: newTotalXP, canEvolve };
    });
    get().persist();
  },

  debugReset: () => {
    set({
      totalXP: 0,
      evolutionStage: 1,
      canEvolve: false,
      books: [],
      currentBookId: null,
      sessions: [],
    });
    get().persist();
  },

  hydrate: async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        set({
          totalXP: data.totalXP ?? 0,
          evolutionStage: data.evolutionStage ?? 1,
          books: data.books ?? [],
          currentBookId: data.currentBookId ?? null,
          sessions: data.sessions ?? [],
          isHydrated: true,
        });
        get().checkEvolution();
      } else {
        set({ isHydrated: true });
      }
    } catch (error) {
      console.error('Failed to hydrate store:', error);
      set({ isHydrated: true });
    }
  },

  persist: async () => {
    try {
      const state = get();
      const data = {
        totalXP: state.totalXP,
        evolutionStage: state.evolutionStage,
        books: state.books,
        currentBookId: state.currentBookId,
        sessions: state.sessions,
      };
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Failed to persist store:', error);
    }
  },
}));
