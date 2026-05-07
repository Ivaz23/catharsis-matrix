import { useState, useEffect } from 'react';

export interface UIPreferences {
  theme: 'dark' | 'light';
  volume: number;
  speed: number;
}

const DEFAULT_PREFERENCES: UIPreferences = {
  theme: 'dark',
  volume: 1,
  speed: 1,
};

export const useUIPreferences = (): [UIPreferences, (prefs: Partial<UIPreferences>) => void] => {
  const [preferences, setPreferences] = useState<UIPreferences>(() => {
    const saved = localStorage.getItem('chubuk_ui_preferences');
    return saved ? JSON.parse(saved) : DEFAULT_PREFERENCES;
  });

  const updatePreferences = (newPrefs: Partial<UIPreferences>) => {
    setPreferences(prev => {
      const updated = { ...prev, ...newPrefs };
      localStorage.setItem('chubuk_ui_preferences', JSON.stringify(updated));
      return updated;
    });
  };

  useEffect(() => {
    // Apply theme
    document.documentElement.className = preferences.theme;
  }, [preferences.theme]);

  return [preferences, updatePreferences];
};
