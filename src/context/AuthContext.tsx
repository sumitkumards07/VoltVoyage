import React, { createContext, useContext, useEffect, useState } from 'react';
import { insforge } from '../services/insforge';

type AuthContextType = {
  session: any | null;
  user: any | null;
  isLoading: boolean;
  refreshSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  isLoading: true,
  refreshSession: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<any | null>(null);
  const [user, setUser] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadSession = async () => {
    try {
      const { data } = await insforge.auth.getCurrentSession();
      setSession(data?.session || null);
      setUser(data?.session?.user || null);
    } catch (e) {
      console.log('Error loading current session', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
    // No onAuthStateChange in InsForge SDK right now, handle login state manually inside components or custom events if needed.
  }, []);

  return (
    <AuthContext.Provider value={{ session, user, isLoading, refreshSession: loadSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
