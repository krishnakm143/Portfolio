import {useCallback} from "react";
import {daysBetween} from "../../shared/dates.js";
import {useSession} from "../data/session.jsx";
import {useLastData} from "../data/store.js";
import {Link} from "../data/router.js";
import {useFilters} from "../data/useFilters.js";
import {LEAD_STATUS_NAMES, shortDate} from "../logic/words.js";
import {Button, ButtonLink} from "../ui/Button.jsx";
import {Figure} from "../ui/Figure.jsx";
import {Filter} from "../ui/Filter.jsx";
import {Mark} from "../ui/Mark.jsx";
import {Page} from "../ui/Page.jsx";
import {PAGE_SIZE, Pager} from "../ui/Pager.jsx";
import {Search} from "../ui/Search.jsx";
import {Empty, LoadError, Loading} from "../ui/States.jsx";
import {Lead} from "./Lead.jsx";
import {NewLead} from "./LeadForm.jsx";
import {Split} from "./Split.jsx";

const STATUSES = [["open", "In progress"], ["joined", "Joined as member"], ["lost", "Not joining"], ["all", "All"]];

function leadFigure(lead, today) {
  if (lead.status === "joined") return {big: "Joined", tone: "plain"};
  if (lead.status === "lost") return {big: "Closed", tone: "faint"};
  if (!lead.nextFollowUpOn) return {big: "Call", small: "not set", tone: "faint"};
  const gap = daysBetween(today, lead.nextFollowUpOn);
  if (gap < 0) return {big: String(-gap), small: "days late", tone: "red"};
  if (gap === 0) return {big: "Today", small: "call", tone: "ink"};
  if (gap === 1) return {big: "Tomorrow", small: "call"};
  const [date, month] = shortDate(lead.nextFollowUpOn).split(" ");
  return {big: date, small: month};
}

function LeadRow({lead, today, selected, search}) {
  return (
    <li className="person-row" data-selected={selected || undefined}>
      <Figure {...leadFigure(lead, today)} />
      <Link to={`/enquiry/${lead.id}${search}`} className="person-link" aria-current={selected ? "true" : undefined}>
        <span className="name">{lead.name}</span>
        <span className="why">
          {lead.status !== "open" && <Mark status={lead.status} names={LEAD_STATUS_NAMES} />}
          {lead.interest && <span>{lead.interest}</span>}
          {lead.source && <span className="quiet">{lead.source}</span>}
        </span>
      </Link>
    </li>
  );
}

function LeadList({selected}) {
  const {today} = useSession();
  const {query, page, setFilters, search} = useFilters("/enquiry");
  const q = query.get("q") ?? "";
  const status = query.get("status") ?? "open";
  const params = new URLSearchParams({q, status, offset: (page - 1) * PAGE_SIZE});
  const {data, error, reload, old} = useLastData(`/api/leads?${params}`);
  const onSearch = useCallback(text => setFilters({q: text}), [setFilters]);
  const filtered = q || status !== "open";
  return (
    <Page title="Enquiries" quiet={Boolean(selected)} action={<ButtonLink look="primary" to="/enquiry/new">Add enquiry</ButtonLink>}>
      <div className="tools">
        <Search value={q} onSearch={onSearch} label="Search enquiries" placeholder="Name or phone" />
        <Filter label="Which ones" value={status} options={STATUSES} onChange={value => setFilters({status: value})} />
      </div>
      {error && !data && <LoadError error={error} retry={reload} />}
      {!data && !error && <Loading rows={6} />}
      {data && (
        <div className="register" data-old={old || undefined}>
          <p className="count" role="status">{data.total} {data.total === 1 ? "enquiry" : "enquiries"}</p>
          {data.leads.length > 0 && (
            <ul className="rows">{data.leads.map(lead => <LeadRow key={lead.id} lead={lead} today={today} selected={String(lead.id) === selected}
              search={search} />)}</ul>
          )}
          {!data.leads.length && (filtered ? (
            <Empty title={q ? `No enquiry found for "${q}".` : "No enquiries in this filter."}>
              <div className="buttons"><Button onClick={() => setFilters({q: "", status: ""})}>Show open enquiries</Button></div>
            </Empty>
          ) : (
            <Empty title="No open enquiries.">
              <p>When someone visits or calls to ask about the gym, save their name and number. They will show up in your Today list on the day to call.</p>
              <div className="buttons"><ButtonLink look="primary" to="/enquiry/new">Add enquiry</ButtonLink></div>
            </Empty>
          ))}
          <Pager page={page} total={data.total} onPage={next => { setFilters({page: next}); window.scrollTo(0, 0); }} />
        </div>
      )}
    </Page>
  );
}

export function Leads({id, mode}) {
  const detail = id === "new" ? <NewLead key="new" /> : id ? <Lead key={`${id}-${mode}`} id={id} editing={mode === "edit"} /> : null;
  return <Split list={<LeadList selected={id} />} detail={detail}
    hint="Pick an enquiry. Past calls and the next one will show here." />;
}
