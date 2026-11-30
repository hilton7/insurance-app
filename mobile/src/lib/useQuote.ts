import { useEffect, useState } from 'react';
import { getQuote, paymentError, type Quote, type QuoteRequest } from './payments';

/** Asks the database for prices whenever the choices change. */
export function useQuote(req: QuoteRequest | null) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = req ? JSON.stringify(req) : '';
  useEffect(() => {
    if (!req) {
      setQuote(null);
      return;
    }
    let alive = true;
    setLoading(true);
    getQuote(req)
      .then((q) => alive && (setQuote(q), setError(null)))
      .catch((e) => alive && setError(paymentError(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { quote, loading, error };
}
