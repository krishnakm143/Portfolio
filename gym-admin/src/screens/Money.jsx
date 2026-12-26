import {useState} from "react";
import {addDays, showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";
import {useSession} from "../data/session.jsx";
import {useLastData} from "../data/store.js";
import {Link} from "../data/router.js";
import {useFilters} from "../data/useFilters.js";
import {METHOD_NAMES, METHODS} from "../logic/words.js";
import {Button, ButtonLink} from "../ui/Button.jsx";
import {Filter} from "../ui/Filter.jsx";
import {Page} from "../ui/Page.jsx";
import {PAGE_SIZE, Pager} from "../ui/Pager.jsx";
import {Empty, LoadError, Loading} from "../ui/States.jsx";
import {CancelPayment} from "./CancelPayment.jsx";

const GONE = "Hataya gaya member";

const monthStart = day => `${day.slice(0, 8)}01`;
const RANGES = [["day", "Aaj"], ["yesterday", "Kal"], ["month", "Is mahine"], ["last", "Pichhle mahine"], ["dates", "Tareekh chunein"]];

function rangeOf(key, query, today) {
  const lastEnd = addDays(monthStart(today), -1);
  switch (key) {
    case "day": return [today, today];
    case "yesterday": return [addDays(today, -1), addDays(today, -1)];
    case "last": return [monthStart(lastEnd), lastEnd];
    case "dates": return [query.get("from") || monthStart(today), query.get("to") || today];
    default: return [monthStart(today), today];
  }
}

function byDay(payments) {
  const groups = [];
  for (const payment of payments) {
    if (groups.at(-1)?.day !== payment.paidOn) groups.push({day: payment.paidOn, payments: []});
    groups.at(-1).payments.push(payment);
  }
  return groups;
}

function PaymentRow({payment, owner, onCancel}) {
  return (
    <li className="line-money" data-cancelled={payment.cancelledAt ? true : undefined}>
      <b className="line-figure">{rupees(payment.amount)}</b>
      <div className="line-main">
        <p>{payment.memberName === GONE ? GONE : <Link to={`/members/${payment.memberId}`} className="name">{payment.memberName}</Link>}</p>
        <p className="quiet">{METHOD_NAMES[payment.method]}, receipt {payment.receiptNo}{payment.createdBy ? `, ${payment.createdBy} ne liya` : ""}</p>
        {payment.note && <p className="typed">{payment.note}</p>}
        {payment.cancelledAt && <p className="cancelled">Cancel kiya{payment.cancelReason ? `: ${payment.cancelReason}` : ""}</p>}
      </div>
      {owner && !payment.cancelledAt && (
        <div className="line-actions">
          <Button look="quiet-danger" aria-label={`${payment.memberName} ka ${rupees(payment.amount)} payment cancel karein`}
            onClick={onCancel}>Cancel</Button>
        </div>
      )}
    </li>
  );
}

function DateRange({from, to, today, onChange}) {
  return (
    <div className="date-range">
      <div className="field"><label htmlFor="from">Kab se</label><input id="from" type="date" value={from} max={to}
        onChange={event => event.target.value && onChange({from: event.target.value})} /></div>
      <div className="field"><label htmlFor="to">Kab tak</label><input id="to" type="date" value={to} min={from} max={today}
        onChange={event => event.target.value && onChange({to: event.target.value})} /></div>
    </div>
  );
}

export function Money() {
  const {today, owner} = useSession();
  const {query, page, setFilters} = useFilters("/paisa");
  const [cancelling, setCancelling] = useState(null);
  const range = query.get("range") ?? "month";
  const method = query.get("method") ?? "all";
  const [from, to] = rangeOf(range, query, today);
  const params = new URLSearchParams({from, to, ...(method !== "all" && {method})});
  const {data, error, reload, old} = useLastData(`/api/payments?${params}&offset=${(page - 1) * PAGE_SIZE}`);
  const split = data && METHODS.filter(([key]) => data.byMethod[key] > 0).map(([key, name]) => `${name} ${rupees(data.byMethod[key])}`);
  const period = from === to ? showDate(from) : `${showDate(from)} se ${showDate(to)}`;

  return (
    <Page title="Paisa" className="page-money">
      <div className="tools">
        <Filter label="Kab ka" value={range} options={RANGES}
          onChange={value => setFilters({range: value === "month" ? "" : value, from: "", to: ""})} />
        <Filter label="Kaise mila" value={method} options={[["all", "Sab tareeke"], ...METHODS]} onChange={value => setFilters({method: value})} />
      </div>
      {range === "dates" && <DateRange from={from} to={to} today={today} onChange={changes => setFilters({from, to, ...changes})} />}
      {error && !data && <LoadError error={error} retry={reload} />}
      {!data && !error && <Loading rows={6} />}
      {data && (
        <div data-old={old || undefined}>
          <div className="sum" role="status">
            <p className="sum-figure">{rupees(data.sum)}</p>
            <p className="sum-words">{period}{split.length > 1 && `. ${split.join(", ")}`}</p>
            {owner && data.total > 0 && <ButtonLink href={`/api/payments.csv?${params}`} download>CSV download karein</ButtonLink>}
          </div>
          {!data.payments.length && (
            <Empty title="In dino mein koi payment nahi.">
              <p>Payment member ke page se ya Aaj ki list se liya jata hai.</p>
              <div className="buttons">
                {method !== "all" && <Button onClick={() => setFilters({method: ""})}>Sab tareeke dikhayein</Button>}
                <ButtonLink to="/members?status=due">Kiski fees baaki hai, dekhein</ButtonLink>
              </div>
            </Empty>
          )}
          {data.payments.length > 0 && <div className="register">{byDay(data.payments).map(group => (
            <section key={group.day}>
              <h2 className="day-title">{group.day === today ? "Aaj" : showDate(group.day)}</h2>
              <ul className="lines lines-money">{group.payments.map(payment => <PaymentRow key={payment.id} payment={payment} owner={owner}
                onCancel={() => setCancelling(payment)} />)}</ul>
            </section>
          ))}</div>}
          <Pager page={page} total={data.total} onPage={next => { setFilters({page: next}); window.scrollTo(0, 0); }} />
        </div>
      )}
      {cancelling && <CancelPayment payment={cancelling} name={cancelling.memberName} onClose={() => setCancelling(null)} />}
    </Page>
  );
}
