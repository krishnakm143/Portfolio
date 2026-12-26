import {keep, refresh} from "./store.js";

// Every save answers with the full record: show it at once, then bring the lists up to date.
export function saved(answer) {
  if (answer?.member) keep(`/api/members/${answer.member.id}`, {member: answer.member});
  if (answer?.lead) keep(`/api/leads/${answer.lead.id}`, {lead: answer.lead});
  refresh();
}
