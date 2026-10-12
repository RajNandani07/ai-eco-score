import { useState } from "react";
import { RAW_FIELDS, SAMPLE, currentPeriod } from "../constants.js";

const EMPTY = Object.fromEntries(RAW_FIELDS.map((f) => [f.key, ""]));

export default function AssessForm({ config, busy, onSubmitRaw, onSubmitQuick }) {
  const [mode, setMode] = useState("raw");
  const [institution, setInstitution] = useState("");
  const [period, setPeriod] = useState(currentPeriod());
  const [values, setValues] = useState(EMPTY);
  const [save, setSave] = useState(true);
  const [quick, setQuick] = useState({});
  const [step, setStep] = useState(0);
  const steps = ["Campus profile", "Monthly resources", "Green cover", "Review"];

  const setField = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  function loadSample() {
    setInstitution(SAMPLE.institution);
    setValues(Object.fromEntries(RAW_FIELDS.map((f) => [f.key, SAMPLE[f.key] ?? ""])));
  }

  function submitRaw(e) {
    e.preventDefault();
    if (step < 3) { setStep(step + 1); return; }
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
            className={mode === "raw" ? "on" : ""}
            onClick={() => setMode("raw")}
          >
            Raw data
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "quick"}
            className={mode === "quick" ? "on" : ""}
            onClick={() => setMode("quick")}
          >
            Quick scores
          </button>
        </div>
      </div>

      {mode === "raw" ? (
        <form onSubmit={submitRaw}>
          <div className="assessment-progress" aria-label="Assessment progress">
            <span>Step {step + 1} of 4 · {steps[step]}</span>
            <progress value={step + 1} max="4" />
          </div>
          <p className="muted small form-intro">
            Enter a month of campus totals. We’ll calculate the per-person indicators and Eco Score
            for you.
          </p>
          {step === 0 && <div className="grid">
            <label className="wide">
              <span>Institution / department</span>
              <input
                required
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
            <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />
            <span>
              <strong>Save this assessment to history</strong>
              <small className="muted">Saved months power trends, forecasts and anomaly checks.</small>
            </span>
          </label>
          }
          <div className="actions">
            {step > 0 && <button type="button" className="ghost" onClick={() => setStep(step - 1)}>Back</button>}
            <button type="submit" className="primary" disabled={busy}>
              {busy ? <><span className="spinner" aria-hidden="true" /> Calculating…</> : step < 3 ? "Continue" : "Calculate Eco Score"}
            </button>
            {step === 0 && <button type="button" className="ghost" onClick={loadSample}>
              Load sample data
            </button>}
          </div>
        </form>
      ) : (
        <form onSubmit={submitQuick}>
          <p className="muted small form-intro">
            Already have indicator scores? Set each one from 0 (worst) to 100 (best). Nothing is
            saved in this mode.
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
