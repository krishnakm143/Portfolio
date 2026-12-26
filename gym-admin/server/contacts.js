import {invalid} from "./http.js";
import {leadDetail, lockLead} from "./leads.js";
import {lockMember, memberDetail} from "./member-detail.js";
import {contactBody, parse} from "./validate.js";

/** One call, message or visit. Its next date always replaces the old one, so an answered follow-up leaves the list. */
export async function addContact(ctx) {
  const values = parse(contactBody(ctx.today), ctx.body);
  if (Boolean(values.memberId) === Boolean(values.leadId)) throw invalid({memberId: "Member ya enquiry mein se ek chunein."});
  return ctx.db.tx(async q => {
    const save = (memberId, leadId, next) => q.query(
      `insert into contacts (member_id, lead_id, kind, outcome, note, next_follow_up_on, created_by, created_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz)`,
      [memberId, leadId, values.kind, values.outcome, values.note, next, ctx.user.id, ctx.now.toISOString()]);

    if (values.memberId) {
      const {id} = await lockMember(q, values.memberId);
      await save(id, null, values.nextFollowUpOn);
      await q.query("update members set next_follow_up_on = $2, version = version + 1 where id = $1", [id, values.nextFollowUpOn]);
      return {member: await memberDetail(q, id, ctx.today)};
    }

    const lead = await lockLead(q, values.leadId);
    if (lead.status === "joined") throw invalid({leadId: "Yeh enquiry member ban chuki hai. Member ke page par likhein."});
    const lost = values.outcome === "not_interested";
    const next = lost ? null : values.nextFollowUpOn;
    await save(null, lead.id, next);
    // A new date on a closed enquiry opens it again, otherwise that call would never come up.
    const status = lost ? "lost" : next ? "open" : lead.status;
    await q.query("update leads set status = $2, next_follow_up_on = $3, version = version + 1 where id = $1", [lead.id, status, next]);
    return {lead: await leadDetail(q, lead.id)};
  });
}
