import React, { createContext, useContext, useEffect, useState } from 'react';
import { insforge } from '../services/insforge';

type AuthContextType = {
  session: any | null;
  user: any | null;
  profile: any | null;
  isLoading: boolean;
  refreshSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  profile: null,
  isLoading: true,
  refreshSession: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<any | null>(null);
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadSession = async () => {
    try {
      const { data } = await insforge.auth.getCurrentSession();
      const currentUser = data?.session?.user || null;
      setSession(data?.session || null);
      setUser(currentUser);

      // Fetch profile with username if user is logged in
      if (currentUser?.id) {
        const { data: profileData } = await insforge.auth.getProfile(currentUser.id);
        setProfile(profileData || null);
      } else {
        setProfile(null);
      }
    } catch (e) {
      console.log('Error loading current session', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  return (
    <AuthContext.Provider value={{ session, user, profile, isLoading, refreshSession: loadSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

