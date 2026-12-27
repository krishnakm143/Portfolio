import TabIcon from "./TabIcon.jsx";
import {hideInstall, install, useInstall, useInstallHidden} from "../install.js";

// `fresh` is before anything was typed in. An iPhone gives the app on the Home Screen its own empty storage, so what is in Safari has to move in a backup.
export default function InstallCard({fresh = false, always = false}) {
  const way = useInstall();
  const hidden = useInstallHidden();
  if (!way || (hidden && !always)) return null;
  return (
    <section className="card install">
      <h2>{way === "share" ? "Put Next Rep on your Home Screen" : "Install Next Rep"}</h2>
      {way === "button" ? <p>It opens like any other app and works without internet.</p> : (
        <>
          <p>{fresh ? "Do this before you start. The app on the Home Screen keeps its own data, and it does not see what you type here." : "Safari can clear the data of a website you have not opened for a week. An app on the Home Screen keeps it."}</p>
          <ol>
            {!fresh && <li>Create a backup {always ? "above" : <>in <a href="#/settings">Settings</a></>}</li>}
            <li>Tap <TabIcon name="share" size={20} /> Share. If you do not see it, tap the three dots next to the address first.</li>
            <li>Tap Add to Home Screen</li>
            {!fresh && <li>Open Next Rep from there and tap Restore backup</li>}
          </ol>
        </>
      )}
      <div className="actions">
        {way === "button" && <button type="button" className="primary" onClick={install}>Install app</button>}
        {!always && <button type="button" onClick={hideInstall}>Not now</button>}
      </div>
    </section>
  );
}
