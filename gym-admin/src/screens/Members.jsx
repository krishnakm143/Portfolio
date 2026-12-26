import {useCallback} from "react";
import {rupees} from "../../shared/money.js";
import {useLastData} from "../data/store.js";
import {Link} from "../data/router.js";
import {useFilters} from "../data/useFilters.js";
import {shortDate} from "../logic/words.js";
import {Button, ButtonLink} from "../ui/Button.jsx";
import {Figure} from "../ui/Figure.jsx";
import {Filter} from "../ui/Filter.jsx";
import {Mark} from "../ui/Mark.jsx";
import {Page} from "../ui/Page.jsx";
import {PAGE_SIZE, Pager} from "../ui/Pager.jsx";
import {Search} from "../ui/Search.jsx";
import {Empty, LoadError, Loading} from "../ui/States.jsx";
import {CameToday} from "./CameToday.jsx";
import {Split} from "./Split.jsx";
import {Member} from "./Member.jsx";
import {NewMember} from "./MemberForm.jsx";

const STATUSES = [
  ["all", "Sabhi"], ["active", "Active"], ["ending", "Jald khatam"], ["ended", "Khatam"], ["due", "Fees baaki"],
  ["none", "Bina membership"], ["archived", "Archive"]
];

function memberFigure(row) {
  if (row.due > 0) return {big: rupees(row.due), small: "baaki", tone: "red"};
  if (row.status === "ending") return {big: row.daysLeft === 0 ? "Aaj" : String(row.daysLeft), small: row.daysLeft === 0 ? "aakhri din" : "din bache", tone: "yellow"};
  if (row.status === "ended") return {big: String(-row.daysLeft), small: "din ho gaye", tone: "grey"};
  if (row.status === "active") return {big: String(row.daysLeft), small: "din bache"};
  return {big: "0", small: "din", tone: "faint"};
}

function MemberRow({row, selected, search}) {
  return (
    <li className="person-row" data-selected={selected || undefined}>
      <Figure {...memberFigure(row)} />
      <Link to={`/members/${row.id}${search}`} className="person-link" aria-current={selected ? "true" : undefined}>
        <span className="name">{row.name}</span>
        <span className="why"><Mark status={row.status} />{row.planName && <span>{row.planName}, {shortDate(row.endsOn)} tak</span>}</span>
      </Link>
      {row.status !== "archived" && <CameToday row={row} />}
    </li>
  );
}

function MemberList({selected}) {
  const {query, page, setFilters, search} = useFilters("/members");
  const q = query.get("q") ?? "";
  const status = query.get("status") ?? "all";
  const params = new URLSearchParams({q, status, offset: (page - 1) * PAGE_SIZE});
  const {data, error, reload, old} = useLastData(`/api/members?${params}`);
  const onSearch = useCallback(text => setFilters({q: text}), [setFilters]);
  const filtered = q || status !== "all";

  return (
    <Page title="Members" quiet={Boolean(selected)} action={<ButtonLink look="primary" to="/members/new">Member jodein</ButtonLink>}>
      <div className="tools">
        <Search value={q} onSearch={onSearch} label="Member khojein" placeholder="Naam ya phone" />
        <Filter label="Kaun se" value={status} options={STATUSES} onChange={value => setFilters({status: value})} />
      </div>
      {error && !data && <LoadError error={error} retry={reload} />}
      {!data && !error && <Loading rows={7} />}
      {data && (
        <div className="register" data-old={old || undefined}>
          <p className="count" role="status">{filtered ? `${data.total} mile` : `Kul ${data.total} member`}</p>
          {data.members.length > 0 && (
            <ul className="rows">{data.members.map(row => <MemberRow key={row.id} row={row} selected={String(row.id) === selected}
              search={search} />)}</ul>
          )}
          {!data.members.length && (filtered ? (
            <Empty title={q ? `"${q}" se koi member nahi mila.` : "Is filter mein koi member nahi."}>
              <div className="buttons">
                <Button onClick={() => setFilters({q: "", status: "all"})}>Sabhi member dikhayein</Button>
              </div>
            </Empty>
          ) : (
            <Empty title="Abhi koi member nahi.">
              <p>Naam aur phone se shuru karein. Baaki baad mein bhar sakte hain.</p>
              <div className="buttons"><ButtonLink look="primary" to="/members/new">Pehla member jodein</ButtonLink></div>
            </Empty>
          ))}
          <Pager page={page} total={data.total} onPage={next => { setFilters({page: next}); window.scrollTo(0, 0); }} />
        </div>
      )}
    </Page>
  );
}

export function Members({id, mode}) {
  const detail = id === "new" ? <NewMember key="new" /> : id ? <Member key={`${id}-${mode}`} id={id} editing={mode === "edit"} /> : null;
  return <Split list={<MemberList selected={id} />} detail={detail} hint="Kisi member ka naam chunein. Fees, membership aur calls yahan dikhenge." />;
}
