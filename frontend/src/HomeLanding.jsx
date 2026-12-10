import { useEffect } from "react";
import ScoreGauge from "./components/ScoreGauge.jsx";

const stories = [
  { number: "01", title: "One clear score.", text: "Bring energy, water, waste, paper, carbon, and green cover into one understandable campus view.", tag: "Assessment", kind: "score" },
  { number: "02", title: "Every indicator counts.", text: "See what is improving and what needs work, with benchmark indicators alongside your predicted Eco Score.", tag: "Insights", kind: "bars" },
  { number: "03", title: "Progress you can follow.", text: "Save each month, uncover unusual changes, and compare your campus against its own history.", tag: "History", kind: "trend" },
  { number: "04", title: "A practical way forward.", text: "Turn the breakdown into focused recommendations your sustainability team can act on.", tag: "Action", kind: "actions" },
];

function CampusArtwork() {
  return <svg className="mm-campus" viewBox="0 0 820 560" role="img" aria-label="Illustration of a greener campus with trees, solar panels, and people">
    <defs>
      <clipPath id="campusShape"><path d="M82 361C91 183 242 63 416 69c180 6 315 120 324 291 8 154-108 205-324 200C174 554 74 508 82 361Z" /></clipPath>
      <pattern id="windows" width="42" height="45" patternUnits="userSpaceOnUse"><rect x="7" y="8" width="24" height="30" rx="3" fill="#A1D8E3" /><path d="M19 8v30" stroke="#fff" strokeWidth="3" /></pattern>
    </defs>
    <path d="M82 361C91 183 242 63 416 69c180 6 315 120 324 291 8 154-108 205-324 200C174 554 74 508 82 361Z" fill="#F7F2E7" />
    <g clipPath="url(#campusShape)">
      <path d="M0 422c185-94 258-59 421-50 150 9 242-40 418-121v310H0Z" fill="#A9D988" />
      <path d="M0 489c166-59 285-22 423-33 176-15 249-98 409-70v195H0Z" fill="#65B978" />
      <path d="M225 332 401 210l189 118v172H225Z" fill="#2B5E4A" />
      <path d="M214 329 401 199l201 130-24 25-177-118-165 118Z" fill="#FF775F" />
      <rect x="246" y="340" width="311" height="152" fill="#FFF9EC" />
      <rect x="252" y="346" width="300" height="142" fill="url(#windows)" />
      <rect x="374" y="406" width="62" height="86" rx="5" fill="#FFCE41" />
      <path d="m318 264 81-55 91 61-81 6Z" fill="#2F9BE8" /><path d="m351 242 59 4m-31-23 60 7" stroke="#B3E8FE" strokeWidth="5" />
      <path d="M137 448V286m0 98c-81 5-104-65-56-101 5-54 70-76 103-28 78-4 93 87 21 120-20 14-45 15-68 9Z" fill="#2F895C" />
      <path d="M137 448V308" stroke="#895636" strokeWidth="17" strokeLinecap="round" />
      <circle cx="111" cy="309" r="53" fill="#41A96E" /><circle cx="169" cy="288" r="63" fill="#56BA71" /><circle cx="205" cy="337" r="50" fill="#30955A" />
      <path d="M654 469V309" stroke="#895636" strokeWidth="17" strokeLinecap="round" /><circle cx="624" cy="294" r="62" fill="#32965B" /><circle cx="680" cy="290" r="70" fill="#5ABB72" /><circle cx="704" cy="352" r="50" fill="#43A969" />
      <path d="M0 516c197-20 246-55 416-29s248 9 404-7" stroke="#F6F1E5" strokeWidth="23" fill="none" />
      <circle cx="564" cy="457" r="15" fill="#2E3433" /><path d="M560 472v44m4-32 28-11" stroke="#2E3433" strokeWidth="11" strokeLinecap="round" /><path d="M549 466c-13-35 15-48 29-27Z" fill="#FFE579" />
      <circle cx="291" cy="468" r="13" fill="#2E3433" /><path d="M289 481v44m0-32-26-10" stroke="#2E3433" strokeWidth="10" strokeLinecap="round" /><path d="M280 481c-8-25 6-35 24-22l7 31Z" fill="#FE8065" />
    </g>
    <circle cx="701" cy="152" r="36" fill="#FFE54E" /><path d="M634 116c17-23 37-22 55-2" stroke="#fff" strokeWidth="12" strokeLinecap="round" fill="none" />
    <path d="M94 180c-25-23-22-49 2-62 10-23 44-29 60-3 26-9 52 15 43 39" fill="#fff" />
    <path d="M742 431c28 18 35 43 20 58" stroke="#289CE6" strokeWidth="10" strokeLinecap="round" fill="none" /><circle cx="75" cy="422" r="9" fill="#FF765E" />
  </svg>;
}

function StoryVisual({ kind }) {
  if (kind === "score") return <div className="mm-visual mm-score"><span className="mm-visual-label">Illustrative score</span><ScoreGauge score={72} category="Good" /><span>Eight indicators · one clear picture</span></div>;
  if (kind === "bars") return <div className="mm-visual mm-bars"><span className="mm-visual-label">Sample breakdown</span>{[["Green cover", 78], ["Renewable energy", 68], ["Recycling", 56], ["Water use", 42]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong><i style={{ "--width": `${value}%` }} /></div>)}</div>;
  if (kind === "trend") return <div className="mm-visual mm-trend"><span className="mm-visual-label">Sample monthly trend</span><svg viewBox="0 0 480 230" aria-hidden="true"><path d="M0 200H480M0 140H480M0 80H480" stroke="#2c2e2a33" /><path d="M5 182C60 170 75 186 119 155s70-37 112-19 68-32 111-49 75-9 133-48" fill="none" stroke="#2c2e2a" strokeWidth="9" strokeLinecap="round" /><circle cx="475" cy="39" r="13" fill="#FF725D" /></svg><span>Follow the changes that matter</span></div>;
  return <div className="mm-visual mm-actions"><span className="mm-visual-label">Sample priorities</span><div><b>01</b><span>Grow renewable electricity</span><em>High impact ↗</em></div><div><b>02</b><span>Reduce water use</span><em>Next step ↗</em></div><div><b>03</b><span>Improve recycling</span><em>Keep going ↗</em></div></div>;
}

export default function HomeLanding({ onStart }) {
  useEffect(() => {
    const elements = document.querySelectorAll(".mm-home [data-reveal]");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !window.IntersectionObserver) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add("is-visible"); observer.unobserve(entry.target); }
      });
    }, { threshold: 0.12 });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return <main className="mm-home">
    <section className="mm-hero">
      <div className="mm-hero-copy"><p className="mm-kicker">Campus sustainability, made clear</p><h1>Real campus<br />impact</h1><p className="mm-hero-tagline">One clear Eco Score</p></div>
      <div className="mm-artwork"><CampusArtwork /></div>
    </section>
    <section className="mm-intro" id="features"><div className="mm-intro-head" data-reveal><p>Eco Score turns campus data into a clear, shared picture of environmental performance. Understand where you stand, discover what needs attention, and make every next step count.</p><button type="button" className="mm-pill-button" onClick={onStart}>Start an assessment <span aria-hidden="true">↗</span></button></div><div className="mm-intro-orbit" aria-hidden="true"><span>ENERGY</span><span>WATER</span><span>WASTE</span><span>GREEN COVER</span></div></section>
    <section className="mm-stories" id="capabilities" aria-label="Eco Score capabilities">{stories.map((story) => <article className="mm-story" key={story.number} data-reveal><div className="mm-story-copy"><span className="mm-index">{story.number} / {story.tag}</span><h2>{story.title}</h2><p>{story.text}</p><button type="button" className="mm-pill-button" onClick={onStart}>Explore {story.tag.toLowerCase()} <span aria-hidden="true">↗</span></button></div><StoryVisual kind={story.kind} /></article>)}</section>
    <section className="mm-callout" data-reveal><span className="mm-index">READY TO BEGIN?</span><h2>Better decisions<br />start with a baseline.</h2><p>Bring your campus data together and see the story it tells.</p><button type="button" className="mm-pill-button" onClick={onStart}>Start an assessment <span aria-hidden="true">↗</span></button><div className="mm-callout-shape" aria-hidden="true">✳</div></section>
    <section className="mm-numbers" id="impact" data-reveal><div><span className="mm-index">THE ECO SCORE</span><h2>A few numbers behind the picture.</h2><p>Each monthly assessment gives your team a common language for progress.</p></div><div className="mm-number-grid"><div><strong>8</strong><span>environmental indicators in one score</span></div><div><strong>0–100</strong><span>points on a transparent scale</span></div><div><strong>3</strong><span>months in the trend projection</span></div></div></section>
    <section className="mm-bottom" data-reveal><p className="mm-index">MAKE THE NEXT MONTH COUNT</p><h2>Let’s grow<br />greener.</h2><button type="button" className="mm-pill-button" onClick={onStart}>Get started <span aria-hidden="true">↗</span></button></section>
  </main>;
}
