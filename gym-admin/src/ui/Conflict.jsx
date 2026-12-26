import {Button} from "./Button.jsx";

// Someone else saved first. Show both versions and let the person decide.
export function Conflict({form, start, current, labels, show = value => value, onMine, onTheirs}) {
  const both = Object.keys(labels).filter(key => current[key] !== start[key]);
  return (
    <div className="conflict" role="alert">
      <p className="state-title">Isi beech kisi aur ne yeh details badal di.</p>
      <table>
        <thead><tr><th scope="col">Kya</th><th scope="col">Unhone save kiya</th><th scope="col">Aapne likha</th></tr></thead>
        <tbody>
          {both.map(key => (
            <tr key={key}>
              <th scope="row">{labels[key]}</th>
              <td>{show(current[key], key) || "Khaali"}</td>
              <td>{form.values[key] === start[key] ? "Badla nahi" : show(form.values[key], key) || "Khaali"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>"Mera save karein" se sirf woh cheezein badlengi jo aapne badli hain.</p>
      <div className="buttons">
        <Button onClick={onTheirs}>Unka rakhein</Button>
        <Button look="primary" busy={form.busy} busyText="Save ho raha hai" onClick={onMine}>Mera save karein</Button>
      </div>
    </div>
  );
}
