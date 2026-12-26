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
  const facts = [["Phone", showPhone(lead.phone)], ["What they want", lead.interest], ["Heard from", lead.source], ["Note", lead.notes]].filter(([, value]) => value);
  const setStatus = status => async () => {
    saved(await patch(`/api/leads/${lead.id}`, {status, version: lead.version}));
    say(status === "open" ? `${lead.name}: enquiry opened again.` : `${lead.name}: enquiry closed.`);
  };
  const failed = error => say(error.message);
  const reopen = useAction(setStatus("open"), failed);
  const shut = useAction(setStatus("lost"), failed);

  return (
    <Page title={lead.name} backTo="/enquiry" backText="Back to enquiries" className="page-record"
      action={<ButtonLink to={`/enquiry/${lead.id}/edit`} aria-label={`Edit ${lead.name}'s details`}>Edit</ButtonLink>}>
      <p className="under-title"><Mark status={lead.status} names={LEAD_STATUS_NAMES} /></p>
      <div ref={place}>
        <div className="record-actions">
          {joined ? <ButtonLink look="primary" to={`/members/${lead.memberId}`}>Open member's page</ButtonLink> : (
            <>
              <CallLink person={lead} onUse={() => contact.open("call")} />
              <Button look="outline" onClick={() => setDialog("message")}>WhatsApp</Button>
              <Button aria-expanded={contact.via === "note"} onClick={() => (contact.via === "note" ? contact.close() : contact.open("note"))}>Note</Button>
              <ButtonLink to={`/members/new?lead=${lead.id}`}>Make member</ButtonLink>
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
          <h2>{lead.status === "lost" ? "Want to talk to them again?" : joined ? "Old enquiry" : "Done with this enquiry?"}</h2>
          <div className="buttons">
            {lead.status === "lost" && <Button busy={reopen.busy} onClick={reopen.run}>Open enquiry again</Button>}
            {lead.status === "open" && <Button busy={shut.busy} onClick={shut.run}>Close enquiry</Button>}
            {owner && <Button look="quiet-danger" onClick={() => setDialog("delete")}>Delete {lead.name}'s enquiry</Button>}
          </div>
        </section>
      )}
      {dialog === "message" && <MessageDialog person={lead} lead onClose={close} onUse={() => { close(); contact.open("whatsapp"); }} />}
      {dialog === "delete" && (
        <Confirm title={`Delete ${lead.name}'s enquiry?`} action="Delete enquiry" busyText="Deleting" onClose={close}
          work={async () => {
          await remove(`/api/leads/${lead.id}`);
          close();
          go("/enquiry", {replace: true});
          saved();
          say(`${lead.name}'s enquiry deleted.`);
        }}>
          <p>The name, phone, note and call history will be deleted. You cannot get them back.{lead.memberId ? " The member's page and payments will stay." : ""}</p>
        </Confirm>
      )}
    </Page>
  );
}

export function Lead({id, editing}) {
  const {data, error, reload} = useData(`/api/leads/${id}`);
  if (data) return editing ? <LeadForm lead={data.lead} /> : <LeadPage lead={data.lead} />;
  return (
    <Page title="Enquiries" backTo="/enquiry" backText="Back to enquiries">
      {!error ? <Loading rows={4} /> : error.code === "not_found"
        ? <div className="state"><p className="state-title">This enquiry was not found.</p><p>It may have been deleted.</p><div
          className="buttons"><ButtonLink to="/enquiry">See enquiries</ButtonLink></div></div>
        : <LoadError error={error} retry={reload} />}
    </Page>
  );
}
