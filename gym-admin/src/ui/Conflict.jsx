import {Button} from "./Button.jsx";

// Someone else saved first. Show both versions and let the person decide.
export function Conflict({form, start, current, labels, show = value => value, onMine, onTheirs}) {
  const both = Object.keys(labels).filter(key => current[key] !== start[key]);
  return (
    <div className="conflict" role="alert">
      <p className="state-title">Someone else changed these details in the meantime.</p>
      <table>
        <thead><tr><th scope="col">Field</th><th scope="col">They saved</th><th scope="col">You typed</th></tr></thead>
        <tbody>
          {both.map(key => (
            <tr key={key}>
              <th scope="row">{labels[key]}</th>
              <td>{show(current[key], key) || "Empty"}</td>
              <td>{form.values[key] === start[key] ? "Not changed" : show(form.values[key], key) || "Empty"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>"Save mine" changes only the things you edited.</p>
      <div className="buttons">
        <Button onClick={onTheirs}>Keep theirs</Button>
        <Button look="primary" busy={form.busy} busyText="Saving" onClick={onMine}>Save mine</Button>
      </div>
    </div>
  );
}
