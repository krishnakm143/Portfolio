import {createContext, useContext, useEffect, useMemo, useState} from "react";
import {call, onLoginLost, post} from "./api.js";
import {forgetAll, refresh} from "./store.js";
import {clearDrafts} from "./drafts.js";

const Session = createContext(null);
export const useSession = () => useContext(Session);

export function SessionProvider({children}) {
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const [lost, setLost] = useState(false);

  async function load() {
    setError(null);
    try {
      setSession(await call("GET", "/api/session"));
    } catch (problem) {
      setError(problem);
    }
  }

  useEffect(() => {
    onLoginLost(() => setLost(true));
    load();
  }, []);

  useEffect(() => {
    if (!error) return undefined;
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, [error]);

  // A tab left open overnight must not keep yesterday's date, nor miss a UPI ID saved in another tab.
  useEffect(() => {
    let last = Date.now();
    async function check() {
      if (document.hidden || Date.now() - last < 10000) return;
      last = Date.now();
      const next = await call("GET", "/api/session").catch(() => null);
      if (next?.user) setSession(next);
    }
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, 600000);
    return () => {
      document.removeEventListener("visibilitychange", check);
      clearInterval(timer);
    };
  }, []);

  const value = useMemo(() => ({
    ...session,
    error,
    lost,
    ready: Boolean(session),
    owner: session?.user?.role === "owner",
    load,
    update: setSession,
    enter(next) {
      // Someone else logging in must not see the last person's lists.
      if (next.user?.id !== session?.user?.id) forgetAll();
      setSession(next);
      setLost(false);
      refresh();
    },
    async logout() {
      const next = await post("/api/logout");
      clearDrafts();
      forgetAll();
      history.replaceState(null, "", "/");
      setSession(next);
      setLost(false);
    },
    leave() {
      clearDrafts();
      forgetAll();
      setSession({...session, user: null});
      setLost(false);
    }
  }), [session, error, lost]);

  return <Session value={value}>{children}</Session>;
}
