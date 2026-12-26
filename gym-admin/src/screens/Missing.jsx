import {ButtonLink} from "../ui/Button.jsx";
import {Page} from "../ui/Page.jsx";

export const Missing = () => (
  <Page title="Page not found">
    <div className="state">
      <p>The address is wrong, or your login cannot open this page.</p>
      <div className="buttons"><ButtonLink look="primary" to="/">Open today's list</ButtonLink></div>
    </div>
  </Page>
);
