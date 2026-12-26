import React, { createContext, useContext, useState, useCallback } from 'react';
import type { UserProfile, SellerProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  userToken: string | null;
  seller: SellerProfile | null;
  sellerToken: string | null;
  adminToken: string | null;
  setUserSession: (user: UserProfile, token: string) => void;
  logoutUser: () => void;
  setSellerSession: (seller: SellerProfile, token: string) => void;
  updateSellerProfileState: (seller: SellerProfile) => void;
  logoutSeller: () => void;
  setAdminToken: (token: string | null) => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  userToken: null,
  seller: null,
  sellerToken: null,
  adminToken: null,
  setUserSession: () => {},
  logoutUser: () => {},
  setSellerSession: () => {},
  updateSellerProfileState: () => {},
  logoutSeller: () => {},
  setAdminToken: () => {},
});

// Tokens are intentionally stored strictly in React memory (never localStorage/sessionStorage)
// so client-side storage cannot be scraped and embedded iframe preview sessions work cleanly.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [userToken, setUserToken] = useState<string | null>(null);

  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [sellerToken, setSellerToken] = useState<string | null>(null);

  const [adminToken, setAdminTokenState] = useState<string | null>(null);

  const setUserSession = useCallback((u: UserProfile, token: string) => {
    setUser(u);
    setUserToken(token);
  }, []);

  const logoutUser = useCallback(() => {
    setUser(null);
    setUserToken(null);
  }, []);

  const setSellerSession = useCallback((s: SellerProfile, token: string) => {
    setSeller(s);
    setSellerToken(token);
  }, []);

  const updateSellerProfileState = useCallback((s: SellerProfile) => {
    setSeller(s);
  }, []);

  const logoutSeller = useCallback(() => {
    setSeller(null);
    setSellerToken(null);
  }, []);

  const setAdminToken = useCallback((token: string | null) => {
    setAdminTokenState(token);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        userToken,
        seller,
        sellerToken,
        adminToken,
        setUserSession,
        logoutUser,
        setSellerSession,
        updateSellerProfileState,
        logoutSeller,
        setAdminToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
