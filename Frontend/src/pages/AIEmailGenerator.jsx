import { useState } from "react";
import toast from "react-hot-toast";
import { motion } from "framer-motion";
import { Mail, Copy, Check, RefreshCw, Wand2, AlertTriangle } from "lucide-react";
import API from "../services/api";
import AIExperienceShell from "../components/AIExperienceShell";

const EMAIL_TYPES = [
  "Sales Email",
  "Follow-up Email",
  "Proposal Email",
  "Meeting Request",
  "Thank You Email",
];

const TONES = ["Professional", "Friendly", "Persuasive", "Formal", "Concise"];

const buildPrompt = (type, ctx, tone) =>
  `You are an expert B2B sales copywriter. Write a ${tone.toLowerCase()} "${type}" for a CRM user based on this context:
${ctx}

Return a ready-to-send email with a compelling Subject line and a clear call to action. Use plain text, no placeholders like [Name] unless required.`;

export default function AIEmailGenerator() {
  const [type, setType] = useState("Sales Email");
  const [ctx, setCtx] = useState("");
  const [tone, setTone] = useState("Professional");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [copied, setCopied] = useState(false);

  const generate = async () => {
    if (!ctx.trim()) {
      toast.error("Please describe the recipient / context");
      return;
    }
    setLoading(true);
    setError("");
    setResult("");
    setCopied(false);
    try {
      const res = await API.post("/ai/chat", { prompt: buildPrompt(type, ctx, tone) });
      if (!res.data?.success) throw new Error(res.data?.message || "Request failed");
      setResult(res.data.answer || "");
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to generate email.");
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy failed");
    }
  };

  return (
    <AIExperienceShell
      icon={Mail}
      eyebrow="Sales correspondence"
      title="AI Email Generator"
      description="Draft clear, ready-to-send B2B emails for the next step in a customer conversation."
      introduction="Choose an email intent, describe the recipient and context, then tune the tone. Generated copy includes a subject line and a clear call to action."
      capabilities={["Five sales email types", "Context-aware drafting", "Subject and call to action"]}
    >
      <div className="ai-workspace-grid grid gap-6 lg:grid-cols-5">
        <div className="ai-workspace-card p-6 space-y-5 bg-white border shadow-sm rounded-3xl border-slate-200 lg:col-span-2">
          <Field label="Email Type">
            <select value={type} onChange={(e) => setType(e.target.value)} className={INPUT}>
              {EMAIL_TYPES.map((t) => (<option key={t} value={t}>{t}</option>))}
            </select>
          </Field>

          <Field label="Recipient / Context">
            <textarea
              value={ctx}
              onChange={(e) => setCtx(e.target.value)}
              rows={4}
              placeholder="e.g. Follow up with Acme Corp after a product demo of our CRM. Decision maker: Sarah, VP Sales."
              className={`${INPUT} resize-none`}
            />
          </Field>

          <Field label="Tone">
            <div className="flex flex-wrap gap-2">
              {TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition border ${
                    tone === t
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </Field>

          <button
            onClick={generate}
            disabled={loading}
            className="flex items-center justify-center w-full gap-2 py-3 text-sm font-semibold text-white transition bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? <RefreshCw size={16} className="animate-spin" /> : <Wand2 size={16} />}
            {loading ? "Generating…" : "Generate Email"}
          </button>
        </div>

        <div className="ai-workspace-card p-6 bg-white border shadow-sm rounded-3xl border-slate-200 lg:col-span-3">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">Generated Email</h3>
            {result && !loading && (
              <div className="flex items-center gap-2">
                <button
                  onClick={generate}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium transition border rounded-xl text-slate-700 border-slate-200 hover:bg-slate-50"
                >
                  <RefreshCw size={15} /> Regenerate
                </button>
                <button
                  onClick={copy}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium transition border rounded-xl text-slate-700 border-slate-200 hover:bg-slate-50"
                >
                  {copied ? <><Check size={15} className="text-green-600" /> Copied</> : <><Copy size={15} /> Copy</>}
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-3.5 rounded-full bg-slate-100 animate-pulse" style={{ width: `${95 - i * 9}%` }} />
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="grid mb-3 rounded-2xl h-12 w-12 place-items-center bg-red-50 text-red-500">
                <AlertTriangle size={24} />
              </div>
              <p className="text-sm text-slate-600">{error}</p>
              <button onClick={generate} className="mt-4 text-sm font-medium text-indigo-600 hover:text-indigo-800">
                Try again
              </button>
            </div>
          ) : result ? (
            <motion.pre
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-sm leading-relaxed whitespace-pre-wrap font-sans text-slate-700"
            >
              {result}
            </motion.pre>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="grid mb-3 rounded-2xl h-12 w-12 place-items-center bg-indigo-50 text-indigo-500">
                <Mail size={24} />
              </div>
              <h4 className="text-sm font-semibold text-slate-700">No email generated yet</h4>
              <p className="max-w-xs mt-1 text-xs text-slate-400">
                Pick an email type, add context and tone, then hit Generate.
              </p>
            </div>
          )}
        </div>
      </div>
    </AIExperienceShell>
  );
}

const INPUT =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-indigo-500/40";

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}
