import {Readable} from "node:stream";
import {loadEnv} from "vite";
import {ask} from "./ai.js";
import {createCheckin} from "./checkin.js";
import {memoryStore} from "./quota.js";

const PATH = "/api/checkin";

// Serves the Netlify function's handler in `vite` and `vite preview`. The weekly counter starts again on restart.
export function checkinApi() {
  let handler;
  const serve = ({middlewares}) => {
    middlewares.use(async (req, res, next) => {
      if (req.url.split("?")[0] !== PATH) return next();
      try {
        const hasBody = !["GET", "HEAD"].includes(req.method);
        const response = await handler(new Request(`http://localhost${PATH}`, {
          method: req.method,
          headers: Object.entries(req.headers).map(([name, value]) => [name, String(value)]),
          ...(hasBody && {body: Readable.toWeb(req), duplex: "half"})
        }));
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
      } catch (error) {
        next(error);
      }
    });
  };
  return {
    name: "checkin-api",
    configResolved({mode, root, envDir}) {
      handler = createCheckin({env: loadEnv(mode, envDir || root, ""), store: memoryStore(), ask});
    },
    configureServer: serve,
    configurePreviewServer: serve
  };
}
