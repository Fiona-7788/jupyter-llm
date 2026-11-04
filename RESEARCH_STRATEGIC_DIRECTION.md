# Strategic direction: RHOAI core notebook image

**Recorded:** 2026-10-13  
**Context:** AI-first Jupyter notebook UI exploration

**Production image verification:** 2026-10-21

## Direction

`jupyter-llm` is the canonical implementation workspace. The runnable
prototype is tested from its OpenShift AI deployment rather than a separate
local side test. GitHub remains a manually controlled publication boundary at
research milestones.

The selected notebook UI should be designed to sit within the Red Hat OpenShift AI (RHOAI) stack, with the default deployment target being the core image:

- **Jupyter | CPU | Python 3.12** — Workbench + Runtime

The live production cluster supplied for validation is running RHOAI 3.5.0.
Its corresponding recommended image is currently labeled **Jupyter | Minimal |
CPU | Python 3.12**, from
`registry.redhat.io/rhoai/odh-workbench-jupyter-minimal-cpu-py312-rhel9`,
ImageStream tag `s2i-minimal-notebook:3.5`. The exact verified digests and the
3.6 upgrade caveat are recorded in [RHOAI_IMPLEMENTATION.md](docs/RHOAI_IMPLEMENTATION.md).

The UI experiment should not depend on specialized notebook images that RHOAI is deprecating, including the PyTorch, TensorFlow, ROCm, or TrustyAI variants.

## Strategic implications for the UI experiment

1. The interaction must remain notebook-native and work in the standard Jupyter Python 3.12 environment.
2. The defining differentiator is support for **multiple branches of implementation renderings within one Jupyter notebook**. A user should be able to ask for alternative approaches, inspect them side by side or sequentially, run them independently, and retain the branch history.
3. The AI experience should be implemented as a separable notebook-side, JupyterLab, or server-extension layer rather than assuming a specialized prebuilt image.
4. The design should preserve a path for customers to add the capability through documented custom images, templates, or scripts.
5. The experiment should account for disconnected environments: small image footprint, limited mirrored artifacts, and minimal additional vulnerability surface.
6. Evaluation criteria must include operational fit in addition to usability:
   - compatibility with the core Jupyter image;
   - Workbench and Runtime parity;
   - support across RHOAI image-deprecation phases;
   - installability in disconnected environments;
   - clarity of upgrade and migration paths;
   - security and maintenance burden.

## Core differentiator: implementation branches

The selected storyboard condition is the minimalist global-prompt flow: one
global prompt progressively instantiates inspectable notebook cells, presents
multiple implementation branches, and requires explicit approval before
selection, execution, or forking. This is the primary UI condition for the
next implementation iteration.

The next UI iteration should make branching a first-class notebook concept rather than treating alternative implementations as separate files or disposable chat responses.

Each branch should preserve:

- the originating intent and prompt;
- the proposed plan and assumptions;
- generated code, rendered output, and execution status;
- required tools, permissions, and policy checks;
- provenance and evidence;
- the ability to compare, select, revise, or fork again.

The intended product is a unified LLM–Jupyter stack. The LLM is not an
adjacent chat surface: it proposes notebook-native implementation branches;
the notebook Model preserves their state and provenance; the Controller
governs approval and execution; and the deployed JupyterLab View makes
parallel experiments and outcomes legible to the user.

The design question is not only where the AI appears in the notebook. It is how the notebook lets a user explore several viable implementations without losing context, reproducibility, or control.

## Product/architecture questions to carry into the next iteration

- Should the preferred UI be delivered as a JupyterLab extension, notebook package, Jupyter Server extension, or a combination?
- Which AI functionality can remain external to the notebook image while preserving the integrated experience?
- What is the minimum custom-image or installation story required for a customer to adopt the design?
- How should the UI communicate image capability, kernel state, approvals, tool access, and degraded/offline operation?

## Source communication

This note captures the RHOAI Notebook image transition announcement: two core images are introduced in 3.6, legacy images are progressively deprecated in 3.6 and 3.7, and fully retired from the Dashboard for new workbenches in 3.8.

- [Notebook Image Deprecation Timeline](https://docs.google.com/spreadsheets/d/17d3m7Ej-G7pQgprqdTXirdtPYuSSUYwU2IW5_vjvyws/edit?usp=sharing)
- RHOAI notebook discussion: `#forum-aaiet-notebooks`
