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

const GONE = "Deleted member";

const monthStart = day => `${day.slice(0, 8)}01`;
const RANGES = [["day", "Today"], ["yesterday", "Tomorrow"], ["month", "This month"], ["last", "Last month"], ["dates", "Pick dates"]];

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
        <p className="quiet">{METHOD_NAMES[payment.method]}, receipt {payment.receiptNo}{payment.createdBy ? `, taken by ${payment.createdBy}` : ""}</p>
        {payment.note && <p className="typed">{payment.note}</p>}
        {payment.cancelledAt && <p className="cancelled">Cancelled{payment.cancelReason ? `: ${payment.cancelReason}` : ""}</p>}
      </div>
      {owner && !payment.cancelledAt && (
        <div className="line-actions">
          <Button look="quiet-danger" aria-label={`Cancel ${payment.memberName}'s payment of ${rupees(payment.amount)}`}
            onClick={onCancel}>Cancel</Button>
        </div>
      )}
    </li>
  );
}

function DateRange({from, to, today, onChange}) {
  return (
    <div className="date-range">
      <div className="field"><label htmlFor="from">From</label><input id="from" type="date" value={from} max={to}
        onChange={event => event.target.value && onChange({from: event.target.value})} /></div>
      <div className="field"><label htmlFor="to">To</label><input id="to" type="date" value={to} min={from} max={today}
        onChange={event => event.target.value && onChange({to: event.target.value})} /></div>
    </div>
  );
}

export function Money() {
  const {today, owner} = useSession();
  const {query, page, setFilters} = useFilters("/money");
  const [cancelling, setCancelling] = useState(null);
  const range = query.get("range") ?? "month";
  const method = query.get("method") ?? "all";
  const [from, to] = rangeOf(range, query, today);
  const params = new URLSearchParams({from, to, ...(method !== "all" && {method})});
  const {data, error, reload, old} = useLastData(`/api/payments?${params}&offset=${(page - 1) * PAGE_SIZE}`);
  const split = data && METHODS.filter(([key]) => data.byMethod[key] > 0).map(([key, name]) => `${name} ${rupees(data.byMethod[key])}`);
  const period = from === to ? showDate(from) : `${showDate(from)} to ${showDate(to)}`;

  return (
    <Page title="Money" className="page-money">
      <div className="tools">
        <Filter label="When" value={range} options={RANGES}
          onChange={value => setFilters({range: value === "month" ? "" : value, from: "", to: ""})} />
        <Filter label="How they paid" value={method} options={[["all", "All methods"], ...METHODS]} onChange={value => setFilters({method: value})} />
      </div>
      {range === "dates" && <DateRange from={from} to={to} today={today} onChange={changes => setFilters({from, to, ...changes})} />}
      {error && !data && <LoadError error={error} retry={reload} />}
      {!data && !error && <Loading rows={6} />}
      {data && (
        <div data-old={old || undefined}>
          <div className="sum" role="status">
            <p className="sum-figure">{rupees(data.sum)}</p>
            <p className="sum-words">{period}{split.length > 1 && `. ${split.join(", ")}`}</p>
            {owner && data.total > 0 && <ButtonLink href={`/api/payments.csv?${params}`} download>Download CSV</ButtonLink>}
          </div>
          {!data.payments.length && (
            <Empty title="No payments in these dates.">
              <p>Take a payment from a member's page or from the Today list.</p>
              <div className="buttons">
                {method !== "all" && <Button onClick={() => setFilters({method: ""})}>Show all methods</Button>}
                <ButtonLink to="/members?status=due">See whose fees are due</ButtonLink>
              </div>
            </Empty>
          )}
          {data.payments.length > 0 && <div className="register">{byDay(data.payments).map(group => (
            <section key={group.day}>
              <h2 className="day-title">{group.day === today ? "Today" : showDate(group.day)}</h2>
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
