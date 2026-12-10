# Product Requirements Document: Eco Score

**Product:** Eco Score for Educational Institutions  
**Status:** Working prototype; ML-based scoring proposed  
**Last updated:** 10 December 2026  
**Project:** ESC Project (BESK508), BMS Institute of Technology and Management

## 1. Summary

Eco Score helps educational institutions measure monthly environmental performance. A user enters campus resource data, receives a 0–100 score with an indicator breakdown and recommendations, and follows changes across saved months. The current score is calculated using explicit benchmarks and weights. A future release may add a trained machine learning (ML) score once independently labelled, representative data is available and the model passes validation.

## 2. Problem and opportunity

Electricity, water, waste, paper, and other sustainability figures are usually kept in separate records. This makes it difficult for a campus to see an overall picture, compare months consistently, identify unusual changes, and choose the next improvement. Eco Score brings these measurements into one repeatable assessment.

## 3. Users

| User | Primary need |
| --- | --- |
| Sustainability coordinator | Enter or import monthly figures, inspect weak indicators, and plan actions. |
| Campus administrator | Review the overall result and whether performance is improving. |
| Project evaluator or researcher | Inspect the methodology, assumptions, and evidence behind a score. |

The present application uses one shared demo account. Institution-specific roles and data isolation are outside the current prototype.

## 4. Goals and success measures

### Goals

1. Produce a repeatable assessment from one month of campus data.
2. Explain the overall score through eight indicator scores and actionable recommendations.
3. Let users compare saved months and spot unusual changes.
4. Introduce an ML-generated score only when it is demonstrably more useful than the transparent baseline and can be explained responsibly.

### Prototype success measures

- A user can complete, save, reopen, and understand an assessment without reading source code.
- Valid CSV history can be imported and displayed in chronological order.
- A campus with at least three saved months can see a trend direction and three-month projection.
- Score calculation, data assumptions, and forecast limitations are visible to users.

Usage and model-quality targets should be set with the project guide before external deployment; the prototype has no production usage baseline.

## 5. Scope and release status

| Capability | Status |
| --- | --- |
| Guided monthly assessment and quick score preview | Implemented |
| Weighted, benchmark-based 0–100 Eco Score | Implemented |
| Indicator breakdown and ranked recommendations | Implemented |
| Saved assessments, CSV import, and history | Implemented |
| Anomaly insights and three-month linear projection | Implemented |
| Shared demo sign-in | Implemented |
| ML model that generates the Eco Score | Proposed; requires labelled data and validation |
| Satellite-derived green cover and map overlay | Planned; green cover is manually entered today |
| Institution-specific accounts and permissions | Future scope |
| Live sensors or IoT integration | Future scope |

## 6. User journeys

### 6.1 Monthly assessment

1. Sign in and open **Assessment**.
2. Select an institution and month; enter occupant count and environmental totals.
3. Resolve any validation errors without losing entered values.
4. Submit as a preview or save to history.
5. Review the overall score, category, indicator chart, recommendations, and anomaly insights.

### 6.2 Import and review progress

1. Download the CSV template and enter historical monthly data.
2. Upload the file and receive either validation errors or the number of saved rows.
3. Open **Progress**, select an institution, and inspect saved scores and the trend graph.
4. Reopen or delete a saved assessment as needed.

### 6.3 Future ML scoring

1. Submit the same validated monthly data.
2. Receive a clearly labelled **ML estimate**, the model version, and the principal factors influencing it.
3. Compare the estimate with the existing benchmark-based score during the evaluation phase.
4. If model inference is unavailable, see a clearly labelled benchmark-based result or an actionable error.

## 7. Functional requirements

### FR-1: Data entry and validation

The system shall accept institution name, month (`YYYY-MM`), occupant count, electricity use, renewable electricity, water use, waste generated, waste recycled, paper use, green-cover percentage, and optional measured carbon emissions. It shall reject invalid values and incompatible totals, including renewable electricity greater than total electricity and recycled waste greater than total waste.

### FR-2: Current benchmark-based scoring

The system shall derive per-person metrics where applicable, map each of eight indicators to a 0–100 score using configured best and worst benchmarks, and calculate the weighted overall score. It shall classify the result as Excellent (80–100), Good (60–<80), Moderate (40–<60), or Needs Improvement (0–<40). The weights and benchmarks shall be available for inspection.

### FR-3: Results and guidance

The result shall show the Eco Score, category, eight indicator scores, and recommendations for weak indicators. Recommendations shall be ranked by the score gain possible if the indicator reached 100. The interface shall distinguish measured carbon from an estimate.

### FR-4: Persistence and history

The user shall be able to preview a result without saving, save a monthly assessment, reopen a saved result, list an institution's months, and delete a month. Saving a second assessment for the same institution and month replaces that month's record; the UI should make this behavior clear before broader use.

### FR-5: CSV import

The system shall provide a CSV template and accept UTF-8 CSV files up to 5 MB and 1,000 data rows. It shall validate all rows before saving any row and report errors or the number of imported records. A row preview and downloadable error report are future improvements.

### FR-6: Trends and anomalies

The Progress view shall plot historical Eco Scores with a visually distinct, dashed three-month projection when at least three months are available. The projection shall be labelled as a simple linear trend, not a seasonal forecast. Anomaly analysis shall activate only when enough historical records exist and shall identify unusual changes, not label them inherently good or bad.

### FR-7: ML-generated score — proposed

The system shall be able to predict a 0–100 Eco Score from validated monthly environmental data using a versioned ML model. It shall return the score, model version, and an understandable explanation of the strongest contributing inputs. The ML score must be explicitly labelled and must not silently replace the current weighted score.

#### Data and training requirements

- Obtain enough representative assessments from multiple institutions and time periods, with permission to use the data.
- Define target scores independently through expert review or another documented external assessment. Do **not** train solely on scores produced by the current weighted formula; that would only teach the model to imitate the existing calculation.
- Document data sources, units, missing-value policy, preprocessing, target definition, and exclusions.
- Keep records from the same institution together when splitting training and evaluation data, and check for time leakage.
- Compare a simple model against the current weighted score before selecting a more complex model.

#### Evaluation and rollout requirements

- Agree on an acceptable error threshold with the project guide before training. Report error on held-out institutions and inspect performance across campus sizes and data-quality groups.
- Test expected score direction for plausible changes, such as reduced electricity use with all other inputs held constant. Investigate counterintuitive outputs.
- Record the model version with every saved ML result so the reason for historical score differences remains traceable.
- Run the model alongside the benchmark score first. Promote the ML score to the primary displayed score only after the agreed evaluation threshold, explanation quality, and expert review are met.
- Reject invalid input before inference. If inference fails, show a clearly labelled benchmark score or an actionable error; never present a fallback as an ML prediction.

#### Acceptance criteria

1. Valid input returns a finite ML score within 0–100, model version, and leading influencing factors.
2. Repeated inference with identical input and model version produces the same result.
3. Invalid input does not reach the model.
4. Held-out evaluation results and dataset provenance are documented and approved before primary-score rollout.
5. The user can tell whether a displayed score came from the ML model or the benchmark formula.

## 8. Data and scoring definitions

| Indicator | Monthly input or derived metric | Better direction | Current weight |
| --- | --- | --- | ---: |
| Electricity | kWh per person | Lower | 15% |
| Renewable energy | Share of total electricity | Higher | 15% |
| Water | Litres per person per day | Lower | 15% |
| Waste | Grams per person per day | Lower | 10% |
| Recycling | Share of total waste | Higher | 15% |
| Paper | Sheets per person | Lower | 5% |
| Green cover | Percentage of campus area | Higher | 10% |
| Carbon | kg CO₂e per person | Lower | 15% |

If measured carbon is omitted, the current system estimates it from nonrenewable electricity and landfilled waste. The estimate excludes transport, generators, cooking fuel, and other sources. Current benchmarks, weights, and emission factors are prototype assumptions, not certification standards. See [scoring methodology](docs/methodology.md) for values and calculations.

## 9. Nonfunctional requirements

- **Clarity:** Label estimates, projections, prototype benchmarks, and model-generated scores accurately. Provide readable charts and useful empty and error states.
- **Accessibility:** Use labelled form controls, keyboard-operable actions, and chart text or tabular data that conveys the same values.
- **Security:** Protect assessment and history endpoints with a session. Before external deployment, replace default demo credentials, configure a persistent session secret, and add institution-level access controls.
- **Reliability:** Keep input validation on the server, avoid partial CSV imports, and make score generation deterministic for a given model or scoring version.
- **Traceability:** Preserve enough input data, scoring method, and version information to explain saved results.
- **Maintainability:** Keep scoring, ML inference, analysis, persistence, and presentation responsibilities separable.

## 10. Dependencies and constraints

- The prototype uses a React frontend, FastAPI backend, SQLite by default, and optional PostgreSQL configuration.
- ML scoring depends on representative, independently labelled data and expert review. No training dataset or validated ML scoring model is identified in the current repository.
- Satellite-based green-cover measurement depends on imagery, campus boundary data, and a separate validation process.
- Current anomaly detection and forecasting require multiple saved months; they are not substitutes for the proposed ML score.

## 11. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Prototype benchmarks are mistaken for official certification. | Display the prototype disclosure and validate values with a sustainability expert. |
| An ML model learns the existing score rather than environmental quality. | Use independent target labels and compare the model against the weighted baseline. |
| A model performs poorly on campuses unlike its training data. | Evaluate on held-out institutions and report subgroup performance before rollout. |
| Incomplete carbon data makes scores appear more precise than they are. | Label estimates and disclose excluded emission sources. |
| Shared demo credentials expose all saved records to every demo user. | Introduce per-institution authorization before real institutional use. |
| Short histories make projections unreliable. | Require at least three months and label projections as directional. |

## 12. Delivery phases

1. **Current prototype:** Complete monthly assessment, benchmark score, results, CSV import, saved history, anomalies, and trend projection.
2. **ML readiness:** Define independent target scores, collect and audit a representative dataset, and agree on evaluation criteria.
3. **ML evaluation:** Train a baseline and candidate model, test on held-out institutions, review explanations, and run alongside the current score.
4. **ML rollout:** Expose a versioned ML estimate after validation; promote it to the primary score only after expert approval and a clear user-facing explanation.
5. **Later expansion:** Satellite green cover, institution-specific access, and optional sensor integrations.

## 13. Open decisions

1. Who will provide and approve independent target scores for ML training?
2. What held-out error threshold and subgroup checks are acceptable for primary-score rollout?
3. Should future official scores use the ML estimate, the benchmark formula, or display both permanently?
4. Which additional emissions sources and campus types must be represented before institutional use?

## 14. Out of scope for the present prototype

Official sustainability certification, fully automated environmental data collection, live satellite analysis, institution-specific accounts, and a production-validated ML score are not delivered by the current application.
