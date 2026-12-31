# Threat Boundary — ML Decision Surface & ROC

An interactive HTML5 Canvas visualization illustrating how a non-linear **ML decision boundary** classifies network packet feature vectors into benign traffic vs. anomalous threat payloads.

## Statistical Concept
- **Decision Contour:** Dynamic non-linear boundary dividing the 2D feature space
- **Margin Sensitivity:** Observations close to the decision surface carry higher uncertainty and brighten in amber
- **Threshold Tuning:** Shifting the threshold directly demonstrates the **Precision vs. Recall / ROC** trade-off.

## Interactive Features
- **Decision Threshold slider** (`-1.00` – `+1.00`)
- **Resample Cloud** button to draw a fresh packet distribution
- **Cursor scatter repulsion**, **Pause / Resume / Reset**, and **Day / Night** toggle
- Live **ROC AUC**, **Flagged Payloads**, and **Precision %** readouts

## Run Locally
Open `index.html` directly in any browser — zero dependencies required.

## Author
**Hasib Al Tawha** — Statistics & Data Science
