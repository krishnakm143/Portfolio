import {ask} from "../../server/ai.js";
import {createCheckin} from "../../server/checkin.js";
import {blobStore} from "../../server/quota.js";

// The store is only opened when it is used: Blobs has no settings outside a request.
const store = {
  get: async (...args) => blobStore().get(...args),
  set: async (...args) => blobStore().set(...args)
};

export default request => createCheckin({env: process.env, store, ask})(request);

export const config = {
  path: "/api/checkin",
  rateLimit: {windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"]}
};
