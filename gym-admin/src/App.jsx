import {useSyncExternalStore} from "react";
import {net} from "./data/api.js";
import {Link, useRoute, useScrollMemory} from "./data/router.js";
import {SessionProvider, useSession} from "./data/session.jsx";
import {Icon} from "./ui/Icon.jsx";
import {NoticeProvider} from "./ui/Notice.jsx";
import {LoadError, Loading} from "./ui/States.jsx";
import {Leads} from "./screens/Leads.jsx";
import {Login, LoginAgain, Setup} from "./screens/Login.jsx";
import {Members} from "./screens/Members.jsx";
import {Missing} from "./screens/Missing.jsx";
import {Money} from "./screens/Money.jsx";
import {More} from "./screens/More.jsx";
import {Today} from "./screens/Today.jsx";

const TABS = [["", "Aaj", "today"], ["members", "Members", "members"], ["enquiry", "Enquiry", "enquiry"], ["paisa", "Paisa", "money"], ["more", "More", "more"]];

function Tabs({at}) {
  const {gym} = useSession();
  return (
    <nav className="tabs" aria-label="Mukhya">
      <p className="tabs-gym">{gym.name}</p>
      <ul>
        {TABS.map(([key, name, icon]) => (
          <li key={name}><Link to={`/${key}`} aria-current={at === key ? "page" : undefined}><Icon name={icon} /><span>{name}</span></Link></li>
        ))}
      </ul>
    </nav>
  );
}

function OfflineBar() {
  const offline = useSyncExternalStore(net.subscribe, net.offline);
  return <div role="status">{offline && <p className="offline">Internet nahi chal raha. Jo dikh raha hai woh purana ho sakta hai, aur save nahi hoga.</p>}</div>;
}

function Screen({parts}) {
  const [at = "", id, mode] = parts;
  const known = id === undefined || /^\d+$/.test(id) || id === "new";
  if (parts.length > 3 || (mode && mode !== "edit")) return <Missing />;
  if (at === "" && !id) return <Today />;
  if (at === "members" && known) return <Members id={id} mode={mode} />;
  if (at === "enquiry" && known) return <Leads id={id} mode={mode} />;
  if (at === "paisa" && !id) return <Money />;
  if (at === "more" && !mode) return <More part={id} />;
  return <Missing />;
}

function Inside() {
  const {path, parts} = useRoute();
  const {ready, error, load, user, needsSetup, lost} = useSession();
  useScrollMemory(path);
  if (!ready) return <main className="door">{error ? <LoadError error={error} retry={load} /> : <Loading rows={4} />}</main>;
  if (!user) return needsSetup ? <Setup /> : <Login />;
  return (
    <div className="desk">
      <Tabs at={parts[0] ?? ""} />
      <main>
        <OfflineBar />
        <Screen parts={parts} />
      </main>
      {lost && <LoginAgain />}
    </div>
  );
}

export const App = () => (
  <SessionProvider><NoticeProvider><Inside /></NoticeProvider></SessionProvider>
);
