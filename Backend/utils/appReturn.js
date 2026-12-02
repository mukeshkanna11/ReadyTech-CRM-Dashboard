// utils/appReturn.js — OAuth return to the ReadyTech mobile app.
// A flow started by the app (`?return=app` on the authenticated OAuth-URL
// request) carries `app: true` inside its SIGNED state; the public callback
// then redirects to the fixed app link below instead of the website. The
// target is a constant — never taken from the request — so this is not an
// open redirect, and website flows (no flag) are unchanged.
// Only non-secret results travel in the link (connected / message / a
// one-time Shopify completion id that only the initiating admin's session
// can redeem). Tokens never leave the server.
import jwt from "jsonwebtoken";

export const APP_RETURN_URL = "mobileapplication://integrations";

/** Authenticated "start OAuth" request asked to come back to the app */
export const wantsAppReturn = (req) => req.query?.return === "app";

/** Routing only: valid signature + purpose required; expiry ignored so an
    expired app flow still lands back in the app with its error. */
export const stateWantsApp = (state, secret, purpose) => {
  if (!state || !secret) return false;
  try {
    const d = jwt.verify(String(state), secret, { ignoreExpiration: true });
    return d?.purpose === purpose && d.app === true;
  } catch {
    return false;
  }
};

export const appRedirect = (provider, params = {}) =>
  `${APP_RETURN_URL}?${new URLSearchParams({ provider, ...params })}`;
