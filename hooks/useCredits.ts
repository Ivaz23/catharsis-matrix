import { useState, useCallback } from 'react';
import { useAuth } from './useAuth';

export const useCredits = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const decrementCredit = useCallback(async () => {
    if (!user) return false;
    
    setLoading(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/decrement-credit', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
      });

      if (!response.ok) {
        throw new Error('Insufficient credits or server error');
      }
      return true;
    } catch (e) {
      setError('Не удалось списать кредит. Проверьте баланс.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [user]);

  return { decrementCredit, loading, error };
};
