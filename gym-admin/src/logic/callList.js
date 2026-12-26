export const SECTIONS = [
  {key: "followUps", title: "Aaj call karna tay tha", tone: "ink"},
  {key: "due", title: "Fees baaki", tone: "red"},
  {key: "ended", title: "Membership khatam", tone: "red"},
  {key: "ending", title: "Jald khatam", tone: "yellow"},
  {key: "missing", title: "Kai din se nahi aaye", tone: "ink"},
  {key: "birthdays", title: "Aaj birthday", tone: "ink"}
];

const keyOf = (section, row) => `${section === "followUps" ? row.type : "member"}-${row.id}`;

// One person, one row: under the most urgent section, with every other reason kept beside it.
export function callList(answer) {
  const people = new Map();
  for (const {key: section} of SECTIONS) {
    for (const row of answer[section] ?? []) {
      const key = keyOf(section, row);
      const known = people.get(key);
      if (known) {
        known.reasons.push(section);
        known.row = {...row, ...known.row};
      } else {
        people.set(key, {key, row, section, reasons: [section], lead: section === "followUps" && row.type === "lead"});
      }
    }
  }
  const all = [...people.values()];
  // Someone already spoken to, with a later date agreed, is not for today.
  const later = all.filter(({row, reasons}) => row.nextFollowUpOn > answer.today && !reasons.includes("birthdays"));
  const now = all.filter(person => !later.includes(person));
  return {
    count: now.length,
    later,
    sections: SECTIONS.map(section => ({...section, people: now.filter(person => person.section === section.key)}))
      .filter(section => section.people.length)
  };
}
