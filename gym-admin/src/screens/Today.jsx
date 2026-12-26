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

const WEEKDAYS = ["Raviwar", "Somwar", "Mangalwar", "Budhwar", "Guruwar", "Shukrawar", "Shaniwar"];
const weekday = day => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];

function Totals({totals}) {
  return (
    <p className="totals">
      <span>Aaj {rupees(totals.collectedToday)} aaye</span>
      <span>Is mahine {rupees(totals.collectedMonth)}</span>
      <Link to="/members?status=due">Baaki {rupees(totals.due)}</Link>
      <Link to="/members?status=active">{totals.active} active member</Link>
    </p>
  );
}

function Nobody({totals, owner}) {
  const fresh = !totals.active && !totals.collectedMonth;
  return fresh ? (
    <Empty title="Register abhi khaali hai.">
      <p>{owner ? "Pehle plan banayein, phir member jodein." : "Member jodne se shuru karein."} Fees, khatam hone wali membership aur calls yahan apne aap aayenge.</p>
      <div className="buttons">
        {owner && <ButtonLink look="primary" to="/more/plans">Plan banayein</ButtonLink>}
        <ButtonLink look={owner ? undefined : "primary"} to="/members/new">Member jodein</ButtonLink>
      </div>
    </Empty>
  ) : (
    <Empty title="Aaj ke saare call ho gaye.">
      <p>Nayi fees, khatam hone wali membership ya tay kiya hua call yahan apne aap aayega.</p>
      <div className="buttons"><ButtonLink to="/enquiry">Enquiry dekhein</ButtonLink></div>
    </Empty>
  );
}

export function Today() {
  const session = useSession();
  const {data, error, reload} = useData("/api/today");
  const [dialog, setDialog] = useState(null);
  const today = data?.today ?? session.today;
  const list = data && callList(data);
  const title = !list ? "Aaj" : list.count ? `Aaj ${list.count} ${list.count === 1 ? "insaan" : "logon"} se baat karni hai` : "Aaj koi call baaki nahi";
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
          <summary className="register-title">Baat ho chuki, agla call baad mein <span>{list.later.length}</span></summary>
          <ul className="rows">{rows(list.later)}</ul>
        </details>
      )}
      {dialog?.kind === "payment" && <PaymentDialog member={dialog.row} onClose={() => setDialog(null)} />}
      {dialog?.kind === "renew" && <RenewDialog member={dialog.row} onClose={() => setDialog(null)} />}
    </Page>
  );
}
