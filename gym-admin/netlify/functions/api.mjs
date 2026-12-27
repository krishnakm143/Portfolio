import {createApp} from "../../server/app.js";
import {pgDb} from "../../server/db.js";

// This one is written in the public source for local use, so here it counts as not set.
const {SETUP_KEY, GYM_TZ} = process.env;
const env = {GYM_TZ, SETUP_KEY: SETUP_KEY === "setup-key" ? undefined : SETUP_KEY};

let app;
let openAddress;

export default (request, context) => {
  // Netlify can hand a running function a new address.
  const address = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL;
  if (!app || address !== openAddress) {
    app = createApp({db: address ? pgDb(address) : null, env});
    openAddress = address;
  }
  return app(request, {ip: context.ip});
};

export const config = {
  path: "/api/*",
  // Five a second from one address: far more than a front desk with several phones needs.
  rateLimit: {windowLimit: 300, windowSize: 60, aggregateBy: ["ip", "domain"]}
};
