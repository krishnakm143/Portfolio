import {useState} from "react";
import {useSession} from "../data/session.jsx";
import {Link} from "../data/router.js";
import {useAction} from "../data/useAction.js";
import {Button} from "../ui/Button.jsx";
import {Icon} from "../ui/Icon.jsx";
import {Page} from "../ui/Page.jsx";
import {Gym} from "./Gym.jsx";
import {Logins} from "./Logins.jsx";
import {Messages} from "./Messages.jsx";
import {Missing} from "./Missing.jsx";
import {Password} from "./Password.jsx";
import {Plans} from "./Plans.jsx";
import {Split} from "./Split.jsx";

const PARTS = [
  {key: "plans", name: "Plans", text: "Mahine, din aur fees", screen: Plans},
  {key: "messages", name: "WhatsApp messages", text: "Har message apne shabdon mein", screen: Messages, owner: true},
  {key: "gym", name: "Gym aur UPI", text: "Naam, phone, UPI ID", screen: Gym, owner: true},
  {key: "logins", name: "Logins", text: "Staff aur owner", screen: Logins, owner: true},
  {key: "password", name: "Password badlein", text: "Sirf aapka", screen: Password}
];

function Menu({selected}) {
  const {user, owner, logout} = useSession();
  const [problem, setProblem] = useState(null);
  const leaving = useAction(async () => {
    setProblem(null);
    await logout();
  }, setProblem);
  return (
    <Page title="More" quiet={Boolean(selected)}>
      <ul className="menu">
        {PARTS.filter(part => owner || !part.owner).map(({key, name, text}) => (
          <li key={key}>
            <Link to={`/more/${key}`} aria-current={selected === key ? "page" : undefined}>
              <span><b>{name}</b><small>{text}</small></span><Icon name="next" />
            </Link>
          </li>
        ))}
        {owner && <li><a href="/api/members.csv" download><span><b>Members ki CSV</b><small>Excel mein kholne ke liye download</small></span></a></li>}
      </ul>
      <div className="who">
        <p><strong>{user.name}</strong>, {owner ? "owner" : "staff"}</p>
        {problem && <p className="problem" role="alert">{problem.message}</p>}
        <Button busy={leaving.busy} busyText="Logout ho raha hai" onClick={leaving.run}>Logout karein</Button>
      </div>
    </Page>
  );
}

export function More({part}) {
  const {owner} = useSession();
  const found = PARTS.find(({key}) => key === part);
  const Screen = found && (owner || !found.owner) ? found.screen : null;
  if (part && !Screen) return <Missing />;
  return <Split list={<Menu selected={part} />} detail={Screen && <Screen key={part} />} hint="Baayein se chunein." />;
}
