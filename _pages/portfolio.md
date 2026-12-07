---
layout: archive
title: "Projects"
permalink: /portfolio/
author_profile: true
---

<style>
.pcards { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; margin: 1em 0 1.5em; }
.pcard { border: 1px solid rgba(128,128,128,0.35); border-radius: 14px; padding: 16px 16px 14px; display: flex; flex-direction: column; background: rgba(128,128,128,0.06); transition: transform .15s ease, box-shadow .15s ease; }
.pcard:hover { transform: translateY(-3px); box-shadow: 0 6px 18px rgba(0,0,0,0.12); }
.pcard .picon { font-size: 1.9em; line-height: 1; margin-bottom: 6px; }
.pcard h3 { margin: 0 0 6px; font-size: 1.02em; line-height: 1.3; }
.pcard p { margin: 0 0 10px; font-size: 0.82em; line-height: 1.45; }
.pcard .pstat { font-weight: 700; }
.pcard .ptags { margin: 0 0 12px; }
.pcard .ptags span { display: inline-block; font-size: 0.68em; padding: 2px 8px; margin: 0 4px 4px 0; border-radius: 999px; border: 1px solid rgba(128,128,128,0.45); }
.pcard .plinks { margin-top: auto; }
.pcard .plinks a { display: inline-block; font-size: 0.76em; font-weight: 700; text-decoration: none; padding: 5px 11px; margin: 0 6px 4px 0; border-radius: 8px; background: #1f4e9e; color: #fff; }
.pcard .plinks a.alt { background: transparent; color: inherit; border: 1px solid rgba(128,128,128,0.55); }
.pcard .plinks a:hover { opacity: 0.85; }
</style>

My research re-interprets cascaded physical processes as autoregressive DAGs and expedites them with Transformers and generative AI, grounded in provable error bounds, to bridge the gap between simulation and experiment. The moonshot goal is to enable autonomous laboratories for tailored light sources.

## Scientific ML for laser systems

<div class="pcards">

<div class="pcard">
<div class="picon">🔆</div>
<h3>PHOTON: Physics-Informed Optical Tokenization</h3>
<p>A representation of electromagnetic waves derived directly from the nonlinear response function, embedding carrier bookkeeping and phase conservation into a Transformer surrogate by construction. <span class="pstat">409× lower error</span> than a published 143.5M-parameter model with only 0.95M parameters, at 0.59 ms per pulse.</p>
<div class="ptags"><span>surrogate modeling</span><span>nonlinear optics</span><span>Transformers</span><span>PyTorch</span></div>
<div class="plinks"><a href="https://github.com/abhimanyu911/photon">GitHub</a><a class="alt" href="https://github.com/abhimanyu911/photon/blob/main/paper/CLEO_2027_PHOTON.pdf">Paper</a></div>
</div>

<div class="pcard">
<div class="picon">🌊</div>
<h3>Retraining-free adaptation of generative models</h3>
<p>A frozen flow-matching model extended to 12 measurement schemes beyond its training distribution, with neither retraining nor new data, through a Bayesian (Kalman) update grounded in each instrument's forward model. <span class="pstat">79% lower error</span> than the best classical algorithm.</p>
<div class="ptags"><span>flow matching</span><span>Bayesian inference</span><span>inverse problems</span></div>
<div class="plinks"><a href="https://github.com/Quantum-Light-Matter-Cooperative-QLMC/copra-flow">GitHub</a><a class="alt" href="https://github.com/Quantum-Light-Matter-Cooperative-QLMC/copra-flow/blob/main/docs/flow_adaptation.md">Math</a></div>
</div>

<div class="pcard">
<div class="picon">⚡</div>
<h3>Generative AI for real-time ultrafast pulse characterization</h3>
<p>A diffusion model that retrieves pulses from sparse spectrograms with <span class="pstat">up to 48× lower amplitude error</span> than CNN and sequence-model baselines, paving the way for super-resolution characterization and retrieval in the UV regime.</p>
<div class="ptags"><span>diffusion models</span><span>spectrographic metrology</span><span>FROG</span></div>
<div class="plinks"><a href="https://arxiv.org/pdf/2511.08764">Preprint</a></div>
</div>

<div class="pcard">
<div class="picon">🧩</div>
<h3>Inverse design of multi-stage laser systems</h3>
<p>A laser system re-interpreted as a graph of stages, with generative models proposing the design one stage at a time and the simulator verifying every proposal, backed by theoretical bounds relating per-stage error to final design error. <span class="pstat">79% of 300</span> held-out design targets attained.</p>
<div class="ptags"><span>inverse design</span><span>digital twins</span><span>simulator in the loop</span></div>
<div class="plinks"><a class="alt" href="/publications/">Manuscript in preparation</a></div>
</div>

</div>

## Machine learning for astrophysics

<div class="pcards">

<div class="pcard">
<div class="picon">🌌</div>
<h3>Redshift estimation with uncertainty</h3>
<p>Redshifts of Fermi/LAT active galactic nuclei estimated with a <span class="pstat">correlation of 0.78</span>, surpassing the prior state of the art, with uncertainty quantified through variational (Bayesian) inference. Published in MNRAS.</p>
<div class="ptags"><span>uncertainty quantification</span><span>Bayesian deep learning</span></div>
<div class="plinks"><a href="https://github.com/abhimanyu911/redshift-regression-with-uncertainty">GitHub</a><a class="alt" href="https://academic.oup.com/mnras/article/527/3/6198/7445008">Paper</a></div>
</div>

<div class="pcard">
<div class="picon">🕳️</div>
<h3>Blazar classification on AWS</h3>
<p>A lightweight neural network that classifies supermassive black hole systems at <span class="pstat">93% accuracy</span> (F1 0.914), 7× faster than the prior state of the art, deployed as an app on AWS EC2. Published in MNRAS and at NeurIPS 2023 ML4PS.</p>
<div class="ptags"><span>self-supervised learning</span><span>deployment</span><span>AWS</span></div>
<div class="plinks"><a href="https://github.com/abhimanyu911/bcu-classification">GitHub</a><a class="alt" href="https://academic.oup.com/mnras/advance-article/doi/10.1093/mnras/stae028/7512220">Paper</a></div>
</div>

<div class="pcard">
<div class="picon">☀️</div>
<h3>Solar plage identification</h3>
<p>An image-processing pipeline that identifies solar plages in Kodaikanal Solar Observatory images at 393.37 nm, served as a Streamlit app with a GCP storage backend. Published in RAS Techniques and Instruments.</p>
<div class="ptags"><span>image processing</span><span>Streamlit</span><span>GCP</span></div>
<div class="plinks"><a href="https://github.com/abhimanyu911/Plages-Identification">GitHub</a><a class="alt" href="https://abhimanyu911-plages-identification-app-yfyqbq.streamlit.app/">App</a><a class="alt" href="https://academic.oup.com/rasti/article/2/1/393/7223482">Paper</a></div>
</div>

</div>

[Click here to see a portfolio of my earlier projects](https://www.datascienceportfol.io/abhimanyu911)
