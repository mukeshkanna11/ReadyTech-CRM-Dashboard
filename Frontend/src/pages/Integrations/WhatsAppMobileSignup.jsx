import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { isFacebookOrigin, loadFacebookSdk } from "../../services/whatsappService";
import { buildEmbeddedSignupLoginOptions } from "../../services/whatsappSignupOptions";

/* Public hand-off page for WhatsApp Embedded Signup started in the ReadyTech
   mobile app. The Facebook JS SDK only runs on a web page, so the app opens
   this page (in its sign-in browser) with the PUBLIC signup config in the URL
   fragment. The page runs the same FB.login as the website and returns only
   Meta's 30-second, single-use code + the chosen number/WABA ids to the app.
   The app (signed in, holding the server-signed state) then calls
   POST /whatsapp/embedded-signup — the code is useless without the app
   secret (server-side) and that admin's session. No login or token here. */
const APP_RETURN_URL = "mobileapplication://integrations";
const backToApp = (params) => {
  window.location.replace(`${APP_RETURN_URL}?${new URLSearchParams({ provider: "whatsapp", ...params })}`);
};

export default function WhatsAppMobileSignup() {
  const { hash } = useLocation();
  const cfg = useMemo(() => {
    const q = new URLSearchParams(hash.replace(/^#/, ""));
    const appId = q.get("appId") || "";
    const configId = q.get("configId") || "";
    if (!/^\d+$/.test(appId) || !/^\d+$/.test(configId)) return null;
    return {
      appId,
      configId,
      apiVersion: /^v\d+\.\d+$/.test(q.get("v") || "") ? q.get("v") : "v21.0",
      esVersion: q.get("es") || "v4",
      sessionInfoVersion: q.get("siv") || "3",
      coexistence: q.get("coex") === "1",
    };
  }, [hash]);

  const [FB, setFB] = useState(null);
  const secure = window.location.protocol === "https:";
  const [error, setError] = useState(
    !cfg
      ? "This signup link is incomplete. Start WhatsApp signup again from the ReadyTech app."
      : !secure
        ? "WhatsApp signup must be opened over HTTPS."
        : null
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!cfg || !secure) return;
    // Load before the tap so FB.login opens inside the user's gesture
    loadFacebookSdk(cfg.appId, cfg.apiVersion).then(setFB).catch((e) => setError(e.message));
  }, [cfg, secure]);

  const start = () => {
    if (!FB || busy) return;
    setBusy(true);
    setError(null);
    let code = null;
    let session = null;
    let done = false;
    let timer = null;

    const finish = (params) => {
      if (done) return;
      done = true;
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
      backToApp(params);
    };
    const tryComplete = () => {
      if (code && session) finish({ code, ...session });
    };

    function onMessage(event) {
      if (!isFacebookOrigin(event.origin)) return;
      let msg;
      try {
        msg = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (msg?.type !== "WA_EMBEDDED_SIGNUP") return;
      const d = msg.data || {};
      if (msg.event === "FINISH" || msg.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING") {
        session = {
          phoneNumberId: String(d.phone_number_id || ""),
          wabaId: String(d.waba_id || ""),
          coexistence: msg.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" ? "1" : "0",
        };
        tryComplete();
      } else if (msg.event === "FINISH_ONLY_WABA") {
        finish({ connected: "0", message: "Signup finished without a phone number. Run it again and add or select a phone number." });
      } else if (msg.event === "CANCEL" || msg.event === "ERROR") {
        finish({
          connected: "0",
          message: d.error_message
            ? `Meta reported an error: ${d.error_message}`.slice(0, 200)
            : "WhatsApp signup was cancelled.",
        });
      }
    }

    window.addEventListener("message", onMessage);
    FB.login(
      (response) => {
        code = response?.authResponse?.code || null;
        if (!code) return finish({ connected: "0", message: "WhatsApp signup was closed before it finished." });
        tryComplete();
        // The code lives 30 s — short window for Meta's session event
        timer = setTimeout(
          () => finish({ connected: "0", message: "Meta did not report which number was set up. Please try again." }),
          15000
        );
      },
      buildEmbeddedSignupLoginOptions(cfg, { coexistence: cfg.coexistence })
    );
  };

  return (
    <main className="grid min-h-screen p-4 bg-slate-50 place-items-center">
      <section className="w-full max-w-md p-6 space-y-4 text-center bg-white border shadow-sm sm:p-8 rounded-2xl border-slate-200">
        <div className="grid w-12 h-12 mx-auto text-white rounded-xl place-items-center bg-[#25D366]"><MessageCircle size={24} /></div>
        <h1 className="text-lg font-semibold text-slate-900">Connect WhatsApp to ReadyTech</h1>
        <p className="text-sm text-slate-500">
          Sign in with Facebook and choose your WhatsApp Business account and phone number. You'll return to the ReadyTech app automatically.
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {cfg && (
          <button
            type="button"
            onClick={start}
            disabled={!FB || busy}
            className="w-full px-4 py-2.5 text-sm font-semibold text-white rounded-lg bg-[#1877F2] disabled:opacity-60"
          >
            {busy ? "Waiting for Facebook…" : FB ? "Continue with Facebook" : "Loading…"}
          </button>
        )}
        <button
          type="button"
          onClick={() => backToApp({ connected: "0", message: "WhatsApp signup was cancelled." })}
          className="w-full text-sm font-medium text-slate-500"
        >
          Back to the app
        </button>
      </section>
    </main>
  );
}
