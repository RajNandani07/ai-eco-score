import { useEffect, useState } from "react";
import { assess, getAssessment, getConfig, getSession, login, logout, quickScore } from "./api.js";
import AssessForm from "./components/AssessForm.jsx";
import CsvUpload from "./components/CsvUpload.jsx";
import HistoryView from "./components/HistoryView.jsx";
import IndicatorChart from "./components/IndicatorChart.jsx";
import Insights from "./components/Insights.jsx";
import ScoreGauge from "./components/ScoreGauge.jsx";
import HomeLanding from "./HomeLanding.jsx";

function useRoute() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const update = () => setPath(location.pathname);
    addEventListener("popstate", update);
    return () => removeEventListener("popstate", update);
  }, []);
  function navigate(next) {
    if (next !== location.pathname) history.pushState({}, "", next);
    setPath(next);
    scrollTo(0, 0);
  }
  return [path, navigate];
}

export default function SiteApp() {
  const [path, navigate] = useRoute();
  const [user, setUser] = useState(undefined);
  const [config, setConfig] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [historyKey, setHistoryKey] = useState(0);
  const [destination, setDestination] = useState("/assessment");

  useEffect(() => {
    getSession().then(setUser).catch(() => setUser(null));
    getConfig().then(setConfig).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    const expired = () => {
      setDestination(location.pathname);
      setUser(null);
    };
    addEventListener("eco-session-expired", expired);
    return () => removeEventListener("eco-session-expired", expired);
  }, []);
  useEffect(() => {
    if (user === null && path !== "/" && path !== "/sign-in") {
      setDestination(path);
      navigate("/sign-in");
    }
  }, [user, path]);
  useEffect(() => {
    if (!user || !path.startsWith("/results/") || path === "/results/preview") return;
    let active = true;
    setResult(null);
    setError("");
    getAssessment(path.split("/")[2]).then((data) => { if (active) setResult(data); })
      .catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [path, user]);
  useEffect(() => {
    if (path === "/results/preview" && !result) setError("This unsaved preview is no longer available. Run a new assessment to see results.");
  }, [path, result]);

  function openProtected(next) {
    if (user) navigate(next);
    else { setDestination(next); navigate("/sign-in"); }
  }
  async function run(call, payload) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await call(payload);
      setResult(data);
      if (data.saved) setHistoryKey((key) => key + 1);
      navigate(data.id ? `/results/${data.id}` : "/results/preview");
    } catch (e) {
      setError(e.message);
      if (e.status === 401) { setDestination("/assessment"); setUser(null); }
    } finally { setBusy(false); }
  }
  async function signOut() {
    await logout();
    setUser(null);
    setResult(null);
    navigate("/");
  }

  const home = path === "/";
  const results = path.startsWith("/results/");
  return <div className={`app ${home ? "landing" : "workspace"}`}>
    <header className="site-header">
      <button className="wordmark" onClick={() => navigate("/")} aria-label="Eco Score home">✳ Eco Score</button>
      <nav aria-label="Main navigation">
        {home ? <><a href="#features">Overview</a><a href="#capabilities">How it works</a><a href="#impact">Impact</a></> : <button onClick={() => navigate("/")}>Home</button>}
        {user && <button onClick={() => navigate("/assessment")}>Assessment</button>}
        {user && <button onClick={() => navigate("/upload/csv")}>CSV import</button>}
        {user && <button onClick={() => navigate("/dashboard")}>Progress</button>}
      </nav>
      {user ? <button className="nav-cta" onClick={signOut}>Sign out</button> : <button className="nav-cta" onClick={() => openProtected("/assessment")}>Get started</button>}
    </header>

    {home && <HomeLanding onStart={() => openProtected("/assessment")} />}

    {path === "/sign-in" && <SignIn onSubmit={async (username, password) => {
      const session = await login(username, password);
      setUser(session);
      navigate(destination);
    }} />}

    {user && path === "/assessment" && <main className="workspace-main"><div className="workspace-heading"><p className="eyebrow">Assessment workspace</p><h1>Measure your campus impact.</h1><p className="muted">Enter one month of data. Your answers stay here if submission fails.</p></div>
      {error && <p className="error" role="alert">{error}</p>}
      <AssessForm config={config} busy={busy} onSubmitRaw={(payload) => run(assess, payload)} onSubmitQuick={(payload) => run(quickScore, payload)} />
    </main>}

    {user && results && <main className="workspace-main"><div className="workspace-heading"><p className="eyebrow">Assessment results</p><h1>{result?.institution ?? "Your Eco Score"}</h1><p className="muted">{result?.period ?? (path === "/results/preview" ? "Unsaved preview" : "Loading saved assessment…")}</p></div>
      {error && <div className="panel error" role="alert">{error} <button className="ghost" onClick={() => navigate("/assessment")}>Return to assessment</button></div>}
      {!result && !error && <div className="panel" role="status">Loading assessment…</div>}
      {result && <><div className="results-page-grid"><section className="panel center"><ScoreGauge score={result.eco_score} category={result.category} /><p className="muted small">{result.scoring_method?.startsWith("xgboost-") ? "Model prediction" : "Weighted indicator score"}</p><p className="muted">{result.saved ? "Saved assessment" : "Preview only — not saved"}</p></section><section className="panel"><h2>Indicator breakdown</h2>{result.scoring_method?.startsWith("xgboost-") && <p className="muted small">Benchmark scores guide actions; they do not add up to the model prediction.</p>}<IndicatorChart indicators={result.indicators} /></section></div><section className="panel result-insights"><Insights result={result} /></section><div className="actions result-actions"><button className="primary" onClick={() => navigate("/assessment")}>New assessment</button><button className="ghost" onClick={() => navigate("/dashboard")}>View progress</button></div></>}
    </main>}

    {user && path === "/upload/csv" && <main className="workspace-main"><div className="workspace-heading"><p className="eyebrow">Bulk import</p><h1>Upload monthly data.</h1></div><CsvUpload onImported={() => setHistoryKey((key) => key + 1)} /></main>}
    {user && path === "/dashboard" && <main className="workspace-main"><div className="workspace-heading"><p className="eyebrow">Progress</p><h1>Follow your campus over time.</h1></div><HistoryView refreshKey={historyKey} /></main>}
    <footer className="foot"><span>Eco Score · Campus sustainability tracking</span>{config && <details><summary>How the score is calculated</summary><p>Monthly assessments use an XGBoost model trained on campus measurements in the supplied college dataset. Monthly resource totals are annualised per occupant. Quick scores use a weighted average. The benchmarks below guide indicator scores and recommendations.</p><ul>{config.indicators.map((indicator) => <li key={indicator.key}>{indicator.label}: {Math.round(indicator.weight * 100)}% — best {indicator.best}, worst {indicator.worst} {indicator.unit}</li>)}</ul></details>}</footer>
  </div>;
}

function SignIn({ onSubmit }) {
  const [username, setUsername] = useState("demo@ecoscore.local");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError("");
    try { await onSubmit(username.trim(), password); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <main className="sign-in-page"><div className="sign-in-intro"><p className="eyebrow">Welcome back</p><h1>A greener campus starts with a clear picture.</h1><p>Sign in to measure, review, and track your institution’s environmental performance.</p></div><form className="panel sign-in-form" onSubmit={submit}>
    <h2>Sign in to Eco Score</h2><p className="muted">Use the demo account to explore the workspace.</p>
    <label>Email<input type="email" required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} /></label>
    <label>Password<input type={show ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
    <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show password</label>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    <div className="demo-credentials"><strong>Demo account</strong><span>demo@ecoscore.local</span><span>Password: demo123</span></div>
  </form></main>;
}
