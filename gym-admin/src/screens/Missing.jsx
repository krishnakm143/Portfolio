import {ButtonLink} from "../ui/Button.jsx";
import {Page} from "../ui/Page.jsx";

export const Missing = () => (
  <Page title="Yeh page nahi mila">
    <div className="state">
      <p>Address galat hai ya yeh page aapke login mein nahi khulta.</p>
      <div className="buttons"><ButtonLink look="primary" to="/">Aaj ki list kholein</ButtonLink></div>
    </div>
  </Page>
);
