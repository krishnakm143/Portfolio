import {useRef, useState} from "react";
import {patch, remove} from "../data/api.js";
import {go} from "../data/router.js";
import {saved} from "../data/saved.js";
import {useSession} from "../data/session.jsx";
import {useData} from "../data/store.js";
import {useAction} from "../data/useAction.js";
import {useContact} from "../data/useContact.js";
import {LEAD_STATUS_NAMES} from "../logic/words.js";
import {Button, ButtonLink} from "../ui/Button.jsx";
import {Mark} from "../ui/Mark.jsx";
import {useNotice} from "../ui/Notice.jsx";
import {Page} from "../ui/Page.jsx";
import {LoadError, Loading} from "../ui/States.jsx";
import {Confirm} from "./Confirm.jsx";
import {ContactForm} from "./ContactForm.jsx";
import {ContactHistory, NextCall} from "./History.jsx";
import {LeadForm} from "./LeadForm.jsx";
import {MessageDialog} from "./MessageDialog.jsx";
import {CallLink, showPhone} from "./Reach.jsx";

function LeadPage({lead}) {
  const {today, owner} = useSession();
  const say = useNotice();
  const [dialog, setDialog] = useState(null);
  const place = useRef(null);
  const contact = useContact(`lead-${lead.id}`, place);
  const close = () => setDialog(null);
  const joined = lead.status === "joined";
  const facts = [["Phone", showPhone(lead.phone)], ["Kya chahiye", lead.interest], ["Kahan se", lead.source], ["Note", lead.notes]].filter(([, value]) => value);
  const setStatus = status => async () => {
    saved(await patch(`/api/leads/${lead.id}`, {status, version: lead.version}));
    say(status === "open" ? `${lead.name}: enquiry phir se chalu.` : `${lead.name}: enquiry band.`);
  };
  const failed = error => say(error.message);
  const reopen = useAction(setStatus("open"), failed);
  const shut = useAction(setStatus("lost"), failed);

  return (
    <Page title={lead.name} backTo="/enquiry" backText="Enquiry par wapas" className="page-record"
      action={<ButtonLink to={`/enquiry/${lead.id}/edit`} aria-label={`${lead.name} ki details badlein`}>Badlein</ButtonLink>}>
      <p className="under-title"><Mark status={lead.status} names={LEAD_STATUS_NAMES} /></p>
      <div ref={place}>
        <div className="record-actions">
          {joined ? <ButtonLink look="primary" to={`/members/${lead.memberId}`}>Member ka page kholein</ButtonLink> : (
            <>
              <CallLink person={lead} onUse={() => contact.open("call")} />
              <Button look="outline" onClick={() => setDialog("message")}>WhatsApp</Button>
              <Button aria-expanded={contact.via === "note"} onClick={() => (contact.via === "note" ? contact.close() : contact.open("note"))}>Note</Button>
              <ButtonLink to={`/members/new?lead=${lead.id}`}>Member banao</ButtonLink>
            </>
          )}
        </div>
        {!joined && contact.via && <ContactForm key={contact.via} person={lead} lead {...contact.form} />}
      </div>
      {lead.status === "open" && <NextCall day={lead.nextFollowUpOn} today={today} />}
      <dl className="facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      <ContactHistory contacts={lead.contacts} />
      {(!joined || owner) && (
        <section className="history leaving">
          <h2>{lead.status === "lost" ? "Phir se baat karni hai?" : joined ? "Purani enquiry" : "Ab baat nahi karni?"}</h2>
          <div className="buttons">
            {lead.status === "lost" && <Button busy={reopen.busy} onClick={reopen.run}>Enquiry phir chalu karein</Button>}
            {lead.status === "open" && <Button busy={shut.busy} onClick={shut.run}>Enquiry band karein</Button>}
            {owner && <Button look="quiet-danger" onClick={() => setDialog("delete")}>{lead.name} ki enquiry delete karein</Button>}
          </div>
        </section>
      )}
      {dialog === "message" && <MessageDialog person={lead} lead onClose={close} onUse={() => { close(); contact.open("whatsapp"); }} />}
      {dialog === "delete" && (
        <Confirm title={`${lead.name} ki enquiry delete karein?`} action="Enquiry delete karein" busyText="Delete ho rahi hai" onClose={close}
          work={async () => {
          await remove(`/api/leads/${lead.id}`);
          close();
          go("/enquiry", {replace: true});
          saved();
          say(`${lead.name} ki enquiry delete ho gayi.`);
        }}>
          <p>Naam, phone, note aur call ka record hat jayega. Yeh wapas nahi aa sakta.{lead.memberId ? " Member ka page aur uske payments bane rahenge." : ""}</p>
        </Confirm>
      )}
    </Page>
  );
}

export function Lead({id, editing}) {
  const {data, error, reload} = useData(`/api/leads/${id}`);
  if (data) return editing ? <LeadForm lead={data.lead} /> : <LeadPage lead={data.lead} />;
  return (
    <Page title="Enquiry" backTo="/enquiry" backText="Enquiry par wapas">
      {!error ? <Loading rows={4} /> : error.code === "not_found"
        ? <div className="state"><p className="state-title">Yeh enquiry nahi mili.</p><p>Shayad delete ho chuki hai.</p><div
          className="buttons"><ButtonLink to="/enquiry">Enquiry dekhein</ButtonLink></div></div>
        : <LoadError error={error} retry={reload} />}
    </Page>
  );
}
