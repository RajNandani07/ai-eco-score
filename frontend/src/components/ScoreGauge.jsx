import { colorForScore } from "../constants.js";

/** Semicircular gauge. pathLength=100 lets the dash length equal the score. */
export default function ScoreGauge({ score, category }) {
  const color = colorForScore(score);
  const arc = "M 20 100 A 80 80 0 0 1 180 100";
  return (
    <figure className="gauge" aria-label={`Eco Score ${score} out of 100, ${category}`}>
      <svg viewBox="0 0 200 118" role="img">
        <path d={arc} pathLength="100" className="gauge-track" />
        <path
          d={arc}
          pathLength="100"
          className="gauge-fill"
          style={{ stroke: color }}
          strokeDasharray={`${score} 100`}
        />
        <text x="100" y="88" textAnchor="middle" className="gauge-score">
          {score.toFixed(1)}
        </text>
        <text x="100" y="110" textAnchor="middle" className="gauge-scale">
          out of 100
        </text>
      </svg>
      <figcaption className="gauge-category" style={{ color }}>
        {category}
      </figcaption>
    </figure>
  );
}
