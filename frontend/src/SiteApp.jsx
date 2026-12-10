import { useEffect, useState } from "react";
import { assess, getAssessment, getConfig, getSession, login, logout, quickScore } from "./api.js";
import AssessForm from "./components/AssessForm.jsx";
import CsvUpload from "./components/CsvUpload.jsx";
import HistoryView from "./components/HistoryView.jsx";
import IndicatorChart from "./components/IndicatorChart.jsx";
import Insights from "./components/Insights.jsx";
import ScoreGauge from "./components/ScoreGauge.jsx";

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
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
      <button className="wordmark" onClick={() => navigate("/")} aria-label="Eco Score home"><span className="logo-sapling" aria-hidden="true">🌱</span> Eco Score</button>
      {home && <button className="mobile-menu-toggle" type="button" aria-expanded={mobileMenuOpen} aria-controls="main-navigation" onClick={() => setMobileMenuOpen((open) => !open)}>Menu</button>}
      <nav id="main-navigation" className={mobileMenuOpen ? "mobile-menu-open" : ""} aria-label="Main navigation">
        {home ? <>
          <button onClick={() => { setMobileMenuOpen(false); navigate("/"); }}>Home</button>
          <button onClick={() => { setMobileMenuOpen(false); scrollToSection("features"); }}>How It Works</button>
          <button onClick={() => { setMobileMenuOpen(false); scrollToSection("impact"); }}>Rewards</button>
          <button onClick={() => { setMobileMenuOpen(false); scrollToSection("mission"); }}>Impact</button>
          <button onClick={() => { setMobileMenuOpen(false); scrollToSection("mission"); }}>About</button>
          <button onClick={() => { setMobileMenuOpen(false); openProtected("/sign-in"); }}>Sign Up</button>
        </> : <>
          {user && <button onClick={() => navigate("/assessment")}>Assessment</button>}
          {user && <button onClick={() => navigate("/upload/csv")}>CSV import</button>}
          {user && <button onClick={() => navigate("/dashboard")}>Progress</button>}
        </>}
      </nav>
      {user ? <button className="nav-cta" onClick={signOut}>Sign out</button> : <button className="nav-cta" onClick={() => openProtected("/assessment")}>{home ? "Join now" : "Get started"}</button>}
    </header>

    {home && <main>
      <section className="landing-hero">
        <p className="hero-pill">A clearer view of campus sustainability</p>
        <h1>Turning data<br />into action.</h1>
        <p>Turn the everyday choices on your campus into a clearer path toward a healthier planet.</p>
        <div className="hero-actions"><button className="primary" onClick={() => openProtected("/assessment")}>Start assessment ↗</button><a className="ghost hero-link" href="#features">Explore features</a></div>
        <div className="hero-photo" aria-hidden="true" />
        <div className="campus-scene" aria-hidden="true"><span className="scene-sun" /><span className="scene-tree left" /><span className="scene-building" /><span className="scene-tree right" /><span className="scene-ground" /></div>
      </section>
      <svg className="hero-curve" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 42 C90 0 180 88 270 42 S450 0 540 42 S720 88 810 42 S990 0 1080 42 S1260 88 1440 42 V80 H0 Z" /></svg>
      <section id="features" className="landing-section how-section"><p className="eyebrow">Your green routine</p><h2>How Eco Score works</h2><p className="section-lead">Measure your campus in a few simple steps, then turn each result into a better next month.</p><div className="feature-grid">
        <article><span>01</span><h3>Collect<br />campus data</h3><p>Add energy, water, waste, recycling, paper, and green-cover totals.</p></article>
        <article><span>02</span><h3>Review<br />your score</h3><p>See the benchmark score, AI prediction, and the indicators behind it.</p></article>
        <article><span>03</span><h3>Improve<br />month by month</h3><p>Use practical recommendations and history to keep your campus moving.</p></article>
        <article><span>04</span><h3>Share<br />your impact</h3><p>Turn saved progress into a clearer sustainability story.</p></article>
      </div></section>
      <section className="landing-section steps-section"><p className="eyebrow">Three steps to impact</p><h2>Make progress visible.</h2><div className="feature-grid three">
        <article><span>01</span><h3>Enter campus data</h3><p>Add a month of environmental totals.</p></article>
        <article><span>02</span><h3>Review your score</h3><p>See the breakdown and the factors behind it.</p></article>
        <article><span>03</span><h3>Keep improving</h3><p>Save each month to follow your trend.</p></article>
      </div></section>
      <section id="mission" className="landing-section mission-section"><div className="mission-art" aria-hidden="true"><div className="mission-orb" /><div className="mission-leaf leaf-one" /><div className="mission-leaf leaf-two" /><div className="mission-leaf leaf-three" /></div><div className="mission-copy"><p className="eyebrow">Our mission</p><h2>Why <em>Eco Score</em>?</h2><p>We’re not just another dashboard. We’re helping campuses understand their footprint and build a cleaner, more accountable future for everyone.</p><ul><li><strong>Transparent benchmarks</strong><span>See exactly what moves your score.</span></li><li><strong>Practical next steps</strong><span>Turn weak indicators into a plan.</span></li><li><strong>Shared momentum</strong><span>Make every month part of a bigger story.</span></li></ul></div></section>
      <section className="landing-section voices-section"><p className="eyebrow">Campus voices</p><h2>Small changes. Big feeling.</h2><div className="quote-grid"><blockquote>“The score helped our facilities team turn a pile of numbers into three actions we could actually own.”<cite>— Dr. Nisha Rao · Greenfield University</cite></blockquote><blockquote>“We finally have a simple way to show our students that progress is happening month by month.”<cite>— Arjun Mehta · Campus Sustainability Lead</cite></blockquote><blockquote>“Clear, practical, and honest about the assumptions behind the score.”<cite>— Maya Thomas · Eco Club Coordinator</cite></blockquote></div></section>
      <section className="landing-section preview-section"><div><p className="eyebrow">Inside the workspace</p><h2>See the story behind the score.</h2><p className="muted">Your result brings the score, indicator breakdown, and recommendations together in one view.</p><button className="primary" onClick={() => openProtected("/assessment")}>Try the assessment</button></div><div className="panel preview-card"><p className="eyebrow">Illustrative preview · sample values</p><ScoreGauge score={68} category="Good" /><div className="preview-bars"><span style={{ width: "82%" }} /><span style={{ width: "64%" }} /><span style={{ width: "72%" }} /></div></div></section>
      <section id="impact" className="impact-cta"><p className="eyebrow">Ready to start?</p><h2>Make an impact.<br />One assessment at a time.</h2><p>Measure smarter, improve together, and give your campus a greener story to tell.</p><button className="primary" onClick={() => openProtected("/assessment")}>Start your baseline ↗</button></section>
    </main>}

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
      {result && <><div className="results-page-grid"><section className="panel center"><ScoreGauge score={result.eco_score} category={result.category} /><p className="muted">{result.saved ? "Saved assessment" : "Preview only — not saved"}</p><div className="prediction-card"><div><span className="eyebrow">AI prediction</span><strong>{result.predicted_eco_score?.toFixed(1) ?? "—"}<small> / 100</small></strong></div><span className="prediction-confidence">{Math.round((result.prediction_confidence ?? 0) * 100)}% confidence</span><p>Trained on synthetic campus data and checked against the transparent benchmark score.</p></div></section><section className="panel"><h2>Indicator breakdown</h2><IndicatorChart indicators={result.indicators} /></section></div><section className="panel result-insights"><Insights result={result} /></section><div className="actions result-actions"><button className="primary" onClick={() => navigate("/assessment")}>New assessment</button><button className="ghost" onClick={() => navigate("/dashboard")}>View progress</button></div></>}
    </main>}

    {user && path === "/upload/csv" && <main className="workspace-main"><div className="workspace-heading"><p className="eyebrow">Bulk import</p><h1>Upload monthly data.</h1></div><CsvUpload onImported={() => setHistoryKey((key) => key + 1)} /></main>}
    {user && path === "/dashboard" && <main className="workspace-main"><div className="workspace-heading"><p className="eyebrow">Progress</p><h1>Follow your campus over time.</h1></div><HistoryView refreshKey={historyKey} /></main>}
    <footer className="foot"><span>Eco Score · Campus sustainability tracking</span><span>Scores use prototype benchmarks, not an official certification.</span>{config && <details><summary>How the score is calculated</summary><p>Eco Score = Σ (weight × indicator score), on a 0–100 scale. Each indicator is scaled between best and worst benchmarks.</p><ul>{config.indicators.map((indicator) => <li key={indicator.key}>{indicator.label}: {Math.round(indicator.weight * 100)}% — best {indicator.best}, worst {indicator.worst} {indicator.unit}</li>)}</ul></details>}</footer>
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
