import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { SiteSettings } from '../types';

const DEFAULT_SETTINGS: SiteSettings = {
  tagline: 'From Ideas to Innovation.',
  contactEmail: '',
  contactPhone: '',
  contactAddress: '',
  businessHours: '',
  socialGithub: '',
  socialLinkedin: '',
  socialInstagram: '',
  socialYoutube: '',
};

interface SettingsContextValue {
  settings: SiteSettings;
  refreshSettings: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  refreshSettings: async () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = (await res.json()) as SiteSettings;
        setSettings(data);
      }
    } catch {
      // Keep defaults on transient network failure
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  return (
    <SettingsContext.Provider value={{ settings, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
