import { useCallback, useEffect, useRef, useState } from "react";
export default function useNotice<Context = never>() {
  const [notice, setNotice] = useState<{
    message: string;
    error: boolean;
    context?: Context;
  } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notify = useCallback((message: string, error = false, context?: Context) => {
    clearTimeout(timer.current);
    setNotice({ message, error, context });
    timer.current = setTimeout(() => setNotice(null), error ? 8000 : 3000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { notice, notify };
}
