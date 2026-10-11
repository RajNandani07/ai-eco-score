import { useEffect, useState } from "react";
import { assess, getConfig, quickScore } from "./api.js";
import AssessForm from "./components/AssessForm.jsx";
import HistoryView from "./components/HistoryView.jsx";
import IndicatorChart from "./components/IndicatorChart.jsx";
import Insights from "./components/Insights.jsx";
import ScoreGauge from "./components/ScoreGauge.jsx";

export default function App() {
  const [tab, setTab] = useState("assess");
  const [config, setConfig] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [historyKey, setHistoryKey] = useState(0);

  useEffect(() => {
    getConfig()
      .then(setConfig)
      .catch((e) => setError(e.message));
  }, []);

  async function run(call, payload) {
    setBusy(true);
    setError("");
    try {
      const data = await call(payload);
      setResult(data);
      if (data.saved) setHistoryKey((k) => k + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Eco Score Calculator</h1>
          <p className="muted">
            One sustainability score for your institution, from energy, water, waste, recycling,
            paper, green cover and carbon.
          </p>
        </div>
        <nav className="seg" aria-label="Sections">
          <button className={tab === "assess" ? "on" : ""} onClick={() => setTab("assess")}>
            Assess
          </button>
          <button className={tab === "history" ? "on" : ""} onClick={() => setTab("history")}>
            History
          </button>
        </nav>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <main>
        {tab === "assess" ? (
          <div className="layout">
            <AssessForm
              config={config}
              busy={busy}
              onSubmitRaw={(p) => run(assess, p)}
              onSubmitQuick={(p) => run(quickScore, p)}
            />
            <div className="results">
              {result ? (
                <>
                  <section className="panel center" aria-live="polite">
                    <ScoreGauge score={result.eco_score} category={result.category} />
                    {result.institution && (
                      <p className="muted">
                        {result.institution} · {result.period}
                        {result.saved && " · saved"}
                      </p>
                    )}
                  </section>
                  <section className="panel">
                    <h2>Indicator breakdown</h2>
                    <IndicatorChart indicators={result.indicators} />
                  </section>
                  <section className="panel">
                    <Insights result={result} />
                  </section>
                </>
              ) : (
                <section className="panel empty">
                  <h2>Your results will appear here</h2>
                  <p className="muted">
                    Fill in a month of data, or press “Load sample data” to see an example.
                  </p>
                </section>
              )}
            </div>
          </div>
        ) : (
          <HistoryView refreshKey={historyKey} />
        )}
      </main>

      <footer className="foot">
        Benchmarks and weights are prototype assumptions, not an official certification standard.
        {config && " "}
        {config && (
          <details>
            <summary>How the score is calculated</summary>
            <p>
              Eco Score = Σ (weight × indicator score), on a 0–100 scale. Each indicator is
              converted to a per-person figure and scaled linearly between a “best” (100) and
              “worst” (0) benchmark.
            </p>
            <ul>
              {config.indicators.map((i) => (
                <li key={i.key}>
                  {i.label}: {Math.round(i.weight * 100)}% — best {i.best}, worst {i.worst} {i.unit}
                </li>
              ))}
            </ul>
            <p>
              Categories: {config.categories.map((c) => `${c.label} ≥ ${c.min_score}`).join(" · ")}
            </p>
          </details>
        )}
      </footer>
    </div>
  );
}
