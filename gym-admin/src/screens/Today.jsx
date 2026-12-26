import {useState} from "react";
import {showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";
import {useSession} from "../data/session.jsx";
import {useData} from "../data/store.js";
import {Link} from "../data/router.js";
import {callList} from "../logic/callList.js";
import {ButtonLink} from "../ui/Button.jsx";
import {Page} from "../ui/Page.jsx";
import {Empty, LoadError, Loading} from "../ui/States.jsx";
import {CallRow} from "./CallRow.jsx";
import {PaymentDialog} from "./PaymentDialog.jsx";
import {RenewDialog} from "./RenewDialog.jsx";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const weekday = day => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];

function Totals({totals}) {
  return (
    <p className="totals">
      <span>{rupees(totals.collectedToday)} received today</span>
      <span>{rupees(totals.collectedMonth)} this month</span>
      <Link to="/members?status=due">{rupees(totals.due)} due</Link>
      <Link to="/members?status=active">{totals.active} active {totals.active === 1 ? "member" : "members"}</Link>
    </p>
  );
}

function Nobody({totals, owner}) {
  const fresh = !totals.active && !totals.collectedMonth;
  return fresh ? (
    <Empty title="Your register is empty.">
      <p>{owner ? "Create your plans first, then add members." : "Start by adding a member."} Fees, memberships about to end and calls will show up here on their own.</p>
      <div className="buttons">
        {owner && <ButtonLink look="primary" to="/more/plans">Create plans</ButtonLink>}
        <ButtonLink look={owner ? undefined : "primary"} to="/members/new">Add member</ButtonLink>
      </div>
    </Empty>
  ) : (
    <Empty title="All calls are done for today.">
      <p>New fees, memberships about to end and planned calls will show up here on their own.</p>
      <div className="buttons"><ButtonLink to="/enquiry">See enquiries</ButtonLink></div>
    </Empty>
  );
}

export function Today() {
  const session = useSession();
  const {data, error, reload} = useData("/api/today");
  const [dialog, setDialog] = useState(null);
  const today = data?.today ?? session.today;
  const list = data && callList(data);
  const title = !list ? "Today" : list.count ? `${list.count} ${list.count === 1 ? "person" : "people"} to contact today` : "No calls left today";
  const rows = people => people.map(person => (
    <CallRow key={person.key} person={person} today={today} onPayment={row => setDialog({kind: "payment", row})}
      onRenew={row => setDialog({kind: "renew", row})} />
  ));

  return (
    <Page title={title} className="page-today">
      <p className="day">{weekday(today)}, {showDate(today)}</p>
      {!data && !error && <Loading rows={6} />}
      {error && !data && <LoadError error={error} retry={reload} />}
      {data && <Totals totals={data.totals} />}
      {list && !list.count && <Nobody totals={data.totals} owner={session.owner} />}
      {list?.sections.map(section => (
        <section key={section.key} className="register" aria-labelledby={`part-${section.key}`}>
          <h2 id={`part-${section.key}`} className="register-title">{section.title} <span>{section.people.length}</span></h2>
          <ul className="rows">{rows(section.people)}</ul>
        </section>
      ))}
      {list?.later.length > 0 && (
        <details className="register later">
          <summary className="register-title">Contacted, next call later <span>{list.later.length}</span></summary>
          <ul className="rows">{rows(list.later)}</ul>
        </details>
      )}
      {dialog?.kind === "payment" && <PaymentDialog member={dialog.row} onClose={() => setDialog(null)} />}
      {dialog?.kind === "renew" && <RenewDialog member={dialog.row} onClose={() => setDialog(null)} />}
    </Page>
  );
}
