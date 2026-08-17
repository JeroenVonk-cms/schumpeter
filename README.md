# Schumpeter Lab

A browser-based toy economy for exploring Schumpeterian competition, innovation and creative destruction.

## Features

- Competing firms with productivity, quality, cost, cash and market share
- Stochastic innovation
- New firm entry
- Bankruptcy and market-share collapse
- Temporary market leadership
- Adjustable creative-destruction / selection pressure
- Herfindahl–Hirschman Index (HHI)
- Market-share chart
- Productivity frontier chart
- Event log for innovations, entrants and exits
- Presets for competitive, disruption-heavy and stagnant economies
- Entirely static: suitable for GitHub Pages

## Library

The simulator uses **Chart.js** for its charts. The actual economy simulation is written in plain JavaScript.

## Deploy

Upload these four files to your GitHub repository root:

- `index.html`
- `style.css`
- `script.js`
- `README.md`

Then enable:

**Settings → Pages → Deploy from a branch → main → / (root)**

## Model logic

Each firm has:

- productivity
- quality
- cost
- cash
- age
- market share

Every simulated year:

1. Market demand changes.
2. Existing firms may innovate.
3. A new firm may enter.
4. Firms compete for demand.
5. Market shares are assigned according to competitiveness.
6. Profits and losses change cash holdings.
7. Weak or insolvent firms may exit.
8. Concentration and productivity statistics are recorded.

The model is designed for intuition and experimentation rather than empirical prediction.
