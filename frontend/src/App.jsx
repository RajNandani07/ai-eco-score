import { useEffect, useState } from "react";
import { assess, getConfig, quickScore } from "./api.js";
import AssessForm from "./components/AssessForm.jsx";
import CsvUpload from "./components/CsvUpload.jsx";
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
        <button
          type="button"
          className="brand brand-home"
          aria-label="Eco Score home — open assessment"
          title="Go to assessment"
          onClick={() => setTab("assess")}
        >
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M25.5 6.5C15 6.5 8 9.5 8 17.5c0 4 2.5 6.5 6 6.5 8 0 11.5-7 11.5-17.5Z" />
              <path d="M5 27c3.5-7 8-11 15-15" />
            </svg>
          </span>
          <div>
            <p className="eyebrow">Sustainability analytics</p>
            <h1>Eco Score</h1>
            <p className="muted brand-description">
              Understand your institution’s environmental performance and track progress over time.
            </p>
          </div>
        </button>
        <nav className="main-nav" aria-label="Sections">
          <button
            className={tab === "assess" ? "on" : ""}
            aria-current={tab === "assess" ? "page" : undefined}
            onClick={() => setTab("assess")}
          >
            <span aria-hidden="true">✳</span>
            New assessment
          </button>
          <button
            className={tab === "history" ? "on" : ""}
            aria-current={tab === "history" ? "page" : undefined}
            onClick={() => setTab("history")}
          >
            <span aria-hidden="true">↗</span>
            Progress
          </button>
        </nav>
        <div className="hero-art" aria-hidden="true">
          <svg viewBox="0 0 360 190" fill="none">
            <circle cx="292" cy="48" r="25" fill="#F5C451" />
            <path d="M0 152c43-24 83-34 128-20 32 10 58 11 90-4 42-19 82-18 142 4v58H0v-38Z" fill="#E3F2E5" />
            <path d="M0 170c46-14 80-18 119-6 42 13 84 10 120-4 44-17 77-14 121-1v31H0v-20Z" fill="#C5E5CC" />
            <rect x="111" y="76" width="102" height="75" rx="5" fill="#fff" stroke="#B7D5BF" strokeWidth="2" />
            <path d="M104 78h116l-12-20h-92l-12 20Z" fill="#2B8A58" />
            <path d="M128 64h20l4 8h-20l-4-8Zm29 0h20l4 8h-20l-4-8Z" fill="#D8F1E1" />
            <rect x="123" y="91" width="20" height="23" rx="2" fill="#D9EEF4" />
            <rect x="153" y="91" width="20" height="23" rx="2" fill="#D9EEF4" />
            <rect x="183" y="91" width="18" height="23" rx="2" fill="#D9EEF4" />
            <path d="M151 151v-25a11 11 0 0 1 22 0v25" fill="#F2C879" />
            <rect x="234" y="90" width="60" height="61" rx="4" fill="#FFF9ED" stroke="#E5D4AE" strokeWidth="2" />
            <path d="M228 92h72l-8-14h-56l-8 14Z" fill="#E9A94B" />
            <rect x="245" y="103" width="15" height="18" rx="2" fill="#D9EEF4" />
            <rect x="269" y="103" width="15" height="18" rx="2" fill="#D9EEF4" />
            <path d="M255 151v-17a8 8 0 0 1 16 0v17" fill="#D9B67A" />
            <path d="M61 151V98m0 23c-16 0-25-9-25-21 14 0 25 8 25 21Zm0 12c14 0 23-8 23-19-13 0-23 7-23 19Z" stroke="#33885A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M319 151v-36m0 15c-11 0-18-7-18-16 10 0 18 6 18 16Zm0 9c10 0 17-6 17-14-9 0-17 5-17 14Z" stroke="#33885A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M35 58c8-9 19-10 27-2-8 8-19 9-27 2Z" fill="#88C99A" />
            <path d="M63 56c-4-9-2-18 6-24 4 10 2 18-6 24Z" fill="#58AD78" />
            <path d="M88 152h225" stroke="#8BBE91" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="art-spark spark-one" />
          <span className="art-spark spark-two" />
        </div>
      </header>

      <section className="impact-mosaic" aria-label="Campus sustainability focus areas">
        <article className="impact-tile tile-energy">
          <span className="impact-art" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <path d="M27 4 12 26h11l-2 18 15-24H25l2-16Z" fill="currentColor" />
            </svg>
          </span>
          <span><strong>Clean energy</strong><small>Power a brighter campus</small></span>
        </article>
        <article className="impact-tile tile-water">
          <span className="impact-art" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <path d="M24 5S11 20 11 29a13 13 0 0 0 26 0C37 20 24 5 24 5Z" fill="currentColor" />
              <path d="M18 30a6 6 0 0 0 6 6" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </span>
          <span><strong>Water wise</strong><small>Make every drop count</small></span>
        </article>
        <article className="impact-tile tile-circular">
          <span className="impact-art" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <path d="M18 11h13l-4-5m4 5-4 5M34 18l7 11-6-1m6 1 1-6M30 36H17l4 5m-4-5 4-5M14 29 7 18l6 1m-6-1-1 6" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span><strong>Circular living</strong><small>Waste less, reuse more</small></span>
        </article>
        <article className="impact-tile tile-nature">
          <span className="impact-art" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <path d="M39 8C22 8 11 13 11 26c0 7 4 11 10 11C34 37 39 25 39 8Z" fill="currentColor" />
              <path d="M8 41c6-12 14-19 25-26" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </span>
          <span><strong>Living nature</strong><small>Grow greener places</small></span>
        </article>
      </section>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <main>
        {tab === "assess" ? (
          <>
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
                    <span className="empty-mark" aria-hidden="true">01</span>
                    <p className="eyebrow">Your overview</p>
                    <h2>Your results will appear here</h2>
                    <p className="muted">
                      Enter a month of data or load the sample to see your score, indicator breakdown
                      and practical recommendations.
                    </p>
                  </section>
                )}
              </div>
            </div>
            <CsvUpload onImported={() => setHistoryKey((k) => k + 1)} />
          </>
        ) : (
          <HistoryView refreshKey={historyKey} />
        )}
      </main>

      <footer className="foot">
        <span>Designed for campus sustainability tracking.</span>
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
