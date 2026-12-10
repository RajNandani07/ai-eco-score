import { useEffect, useRef, useState } from "react";
import { RAW_FIELDS, SAMPLE, currentPeriod } from "../constants.js";

const EMPTY = Object.fromEntries(RAW_FIELDS.map((f) => [f.key, ""]));
const DEMO_ACTIONS = [
  "institution", "period", "next-profile",
  ...RAW_FIELDS.filter((f) => !["green_cover_pct", "carbon_tco2e"].includes(f.key)).map((f) => f.key),
  "next-resources", "green_cover_pct", "carbon_tco2e", "next-cover", "calculate",
];

export default function AssessForm({ config, busy, onSubmitRaw, onSubmitQuick }) {
  const [mode, setMode] = useState("raw");
  const [institution, setInstitution] = useState("");
  const [period, setPeriod] = useState(currentPeriod());
  const [values, setValues] = useState(EMPTY);
  const [save, setSave] = useState(true);
  const [quick, setQuick] = useState({});
  const [step, setStep] = useState(0);
  const [demoIndex, setDemoIndex] = useState(null);
  const [cursor, setCursor] = useState(null);
  const formRef = useRef(null);
  const draftRef = useRef(null);
  const demoRunning = demoIndex !== null;
  const steps = ["Campus profile", "Monthly resources", "Green cover", "Review"];

  function stopDemo() {
    setDemoIndex(null);
    setCursor(null);
    if (draftRef.current) {
      const draft = draftRef.current;
      setInstitution(draft.institution);
      setPeriod(draft.period);
      setValues(draft.values);
      setSave(draft.save);
      setStep(draft.step);
      draftRef.current = null;
    }
  }

  function startDemo() {
    draftRef.current = { institution, period, values, save, step };
    setStep(0);
    setInstitution("");
    setValues(EMPTY);
    setSave(false);
    setDemoIndex(0);
  }

  useEffect(() => {
    if (demoIndex === null) return;
    const action = DEMO_ACTIONS[demoIndex];
    const target = formRef.current?.querySelector(`[data-demo="${action}"]`);
    if (!target) { setDemoIndex(null); setCursor(null); return; }
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ block: "center", behavior: "instant" });
    const placeCursor = () => {
      const bounds = target.getBoundingClientRect();
      setCursor({ x: bounds.left + Math.min(bounds.width * 0.7, bounds.width - 20), y: bounds.top + bounds.height / 2 });
    };
    placeCursor();
    window.addEventListener("scroll", placeCursor, true);
    window.addEventListener("resize", placeCursor);
    const timer = setTimeout(() => {
      if (action === "institution") setInstitution(SAMPLE.institution);
      else if (action === "period") setPeriod(currentPeriod());
      else if (action.startsWith("next-")) setStep((value) => value + 1);
      else if (action === "calculate") {
        setDemoIndex(null);
        setCursor(null);
        draftRef.current = null;
        submitAssessment();
        return;
      } else setValues((previous) => ({ ...previous, [action]: SAMPLE[action] ?? "" }));
      setDemoIndex((index) => index === null ? null : index + 1);
    }, reducedMotion ? 300 : action === "calculate" ? 1400 : 850);
    const stopWhenHidden = () => { if (document.hidden) stopDemo(); };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", placeCursor, true);
      window.removeEventListener("resize", placeCursor);
      document.removeEventListener("visibilitychange", stopWhenHidden);
    };
  }, [demoIndex]);

  const setField = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  function loadSample() {
    setInstitution(SAMPLE.institution);
    setValues(Object.fromEntries(RAW_FIELDS.map((f) => [f.key, SAMPLE[f.key] ?? ""])));
  }

  function submitRaw(e) {
    e.preventDefault();
    if (step < 3) { setStep(step + 1); return; }
    submitAssessment();
  }

  function submitAssessment() {
    const payload = { institution: institution.trim(), period, save };
    for (const f of RAW_FIELDS) {
      const raw = values[f.key];
      if (raw === "" && f.optional) continue;
      payload[f.key] = Number(raw);
    }
    onSubmitRaw(payload);
  }

  function submitQuick(e) {
    e.preventDefault();
    const payload = {};
    for (const ind of config?.indicators ?? []) {
      payload[`${ind.key}_score`] = Number(quick[ind.key] ?? 50);
    }
    onSubmitQuick(payload);
  }

  return (
    <section className="panel" aria-labelledby="h-form">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Assessment</p>
          <h2 id="h-form">Add monthly data</h2>
        </div>
        <div className="seg" role="tablist" aria-label="Input mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "raw"}
            disabled={demoRunning || busy}
            className={mode === "raw" ? "on" : ""}
            onClick={() => setMode("raw")}
          >
            Raw data
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "quick"}
            disabled={demoRunning || busy}
            className={mode === "quick" ? "on" : ""}
            onClick={() => setMode("quick")}
          >
            Quick scores
          </button>
        </div>
      </div>

      {mode === "raw" ? (
        <form ref={formRef} onSubmit={submitRaw}>
          {demoRunning && <div className="assessment-demo-status" role="status"><span>Cursor demo · {steps[step]}</span><span>Sample data · preview only</span></div>}
          {demoRunning && cursor && <div className="assessment-demo-cursor" aria-hidden="true" style={{ transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)` }}><svg viewBox="0 0 28 34" width="28" height="34"><path d="M3 2v25l7-7 6 12 5-3-6-11h10Z" fill="var(--text)" stroke="var(--surface)" strokeWidth="2" strokeLinejoin="round" /></svg><span>Demo</span></div>}
          <div className="assessment-progress" aria-label="Assessment progress">
            <span>Step {step + 1} of 4 · {steps[step]}</span>
            <progress value={step + 1} max="4" />
          </div>
          <p className="muted small form-intro">
            Enter a month of campus totals. We’ll estimate your Eco Score using a model trained on
            synthetic college data, treating this month as representative of the year.
          </p>
          {step === 0 && <div className="grid">
            <label className="wide">
              <span>Institution / department</span>
              <input
                required
                data-demo="institution"
                readOnly={demoRunning}
                maxLength={120}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="e.g. Main Campus"
              />
            </label>
            <label className="wide">
              <span>Month</span>
              <input
                required
                type="month"
                data-demo="period"
                readOnly={demoRunning}
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              />
            </label>
          </div>}
          {(step === 1 || step === 2) && <div className="grid">
            {RAW_FIELDS.filter((f) => step === 1 ? !["green_cover_pct", "carbon_tco2e"].includes(f.key) : ["green_cover_pct", "carbon_tco2e"].includes(f.key)).map((f) => (
              <label key={f.key} className={f.key === "carbon_tco2e" ? "field-span" : ""}>
                <span>
                  {f.label} <em>({f.unit})</em>
                  {f.optional && <em> — optional</em>}
                </span>
                <input
                  required={!f.optional}
                  data-demo={f.key}
                  readOnly={demoRunning}
                  type="number"
                  inputMode="decimal"
                  step={f.step ?? "any"}
                  min={f.min}
                  max={f.max}
                  value={values[f.key]}
                  onChange={setField(f.key)}
                />
                {f.hint && <small className="muted">{f.hint}</small>}
              </label>
            ))}
          </div>
          }
          {step === 3 && <div className="review-summary">
            <h3>Review before calculating</h3>
            <p><strong>{institution}</strong> · {period}</p>
            <dl>{RAW_FIELDS.map((f) => <div key={f.key}><dt>{f.label}</dt><dd>{values[f.key] || (f.optional ? "Estimated" : "—")} {values[f.key] && f.unit}</dd></div>)}</dl>
          </div>}
          {step === 3 &&
          <label className="check">
            <input type="checkbox" checked={save} disabled={demoRunning} onChange={(e) => setSave(e.target.checked)} />
            <span>
              <strong>Save this assessment to history</strong>
              <small className="muted">Saved months power trends, forecasts and anomaly checks.</small>
            </span>
          </label>
          }
          <div className="actions assessment-actions">
            {step > 0 && <button type="button" className="ghost" disabled={demoRunning || busy} onClick={() => setStep(step - 1)}>Back</button>}
            <button type="submit" className="primary" data-demo={step === 0 ? "next-profile" : step === 1 ? "next-resources" : step === 2 ? "next-cover" : "calculate"} disabled={busy || demoRunning}>
              {busy ? <><span className="spinner" aria-hidden="true" /> Calculating…</> : step < 3 ? "Continue" : "Calculate Eco Score"}
            </button>
            {step === 0 && <button type="button" className="ghost" disabled={demoRunning || busy} onClick={loadSample}>
              Load sample data
            </button>}
            {(step === 0 || demoRunning) && <button type="button" className="ghost assessment-demo-toggle" disabled={busy} onClick={demoRunning ? stopDemo : startDemo} title="Watch sample data fill the form and calculate an unsaved model score"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20">{demoRunning ? <rect x="5" y="5" width="10" height="10" rx="1" fill="currentColor" /> : <path d="m6 3 11 7-11 7Z" fill="currentColor" />}</svg>{demoRunning ? "Stop demo" : "Cursor demo"}</button>}
          </div>
        </form>
      ) : (
        <form onSubmit={submitQuick}>
          <p className="muted small form-intro">
            Already have indicator scores? Set each one from 0 (worst) to 100 (best). Nothing is
            saved in this mode. This uses a weighted average, rather than the campus prediction model.
          </p>
          <div className="sliders">
            {(config?.indicators ?? []).map((ind) => {
              const v = quick[ind.key] ?? 50;
              return (
                <label key={ind.key}>
                  <span>
                    {ind.label} <output>{v}</output>
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={v}
                    onChange={(e) => setQuick((q) => ({ ...q, [ind.key]: e.target.value }))}
                  />
                </label>
              );
            })}
          </div>
          <div className="actions">
            <button type="submit" className="primary" disabled={busy || !config}>
              {busy ? <><span className="spinner" aria-hidden="true" /> Calculating…</> : "Calculate Eco Score"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
