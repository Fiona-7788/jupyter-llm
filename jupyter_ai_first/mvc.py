"""MVC surface for the AI-first branching notebook experiment.

The model is independent of IPython and ipywidgets. This keeps the research
condition testable in a normal Python process while the view and controller
provide the notebook-facing interaction used in OpenShift AI.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any, Callable, Sequence

from .branches import BranchExperiment, ImplementationBranch
from .execution import BranchExecutor, KernelExecutor, RecordingExecutor
from .providers import (
    DeterministicProvider,
    LLMProvider,
    ProviderError,
    build_provider,
    default_decision_point,
    default_plan,
    default_workflow,
    validate_workflow,
)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class BranchNotebookEvent:
    """One user-visible state transition in a branch experiment."""

    type: str
    at: str = field(default_factory=_now)
    payload: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class BranchNotebookModel:
    """State and transitions for the global-prompt branching condition."""

    def __init__(
        self,
        experiment_factory: Callable[[str], BranchExperiment] | None = None,
        provider: LLMProvider | None = None,
        executor: KernelExecutor | None = None,
        branch_executor: BranchExecutor | None = None,
        context_names: Sequence[str] | None = None,
        context_descriptions: Sequence[str] | None = None,
    ) -> None:
        self._experiment_factory = experiment_factory
        self.provider = provider or build_provider()
        self.executor = executor or RecordingExecutor()
        self.branch_executor = branch_executor
        self.context_names = tuple(context_names or ())
        self.context_descriptions = tuple(context_descriptions or ())
        self.experiment: BranchExperiment | None = None
        self.events: list[BranchNotebookEvent] = []
        self.plan: dict[str, Any] | None = None
        self.workflow = []
        self.decision_point: dict[str, Any] = default_decision_point()
        self.provider_metadata: dict[str, Any] = {}
        self.artifacts: list[dict[str, str]] = []

    def generate(self, request: str) -> BranchExperiment:
        request = request.strip()
        if not request:
            raise ValueError("A global prompt is required")
        if self._experiment_factory is not None:
            proposal = DeterministicProvider().propose(request)
            proposal.experiment = self._experiment_factory(request)
        else:
            try:
                proposal = self.provider.propose(self._provider_request(request))
                proposal.experiment.request = request
            except ProviderError as error:
                self.events.append(BranchNotebookEvent("provider_error", payload={"error": str(error)}))
                fallback = DeterministicProvider().propose(request)
                fallback.fallback = True
                fallback.provider = getattr(self.provider, "name", "unknown")
                proposal = fallback
        self.experiment = proposal.experiment
        self.plan = proposal.plan or default_plan()
        self.workflow = proposal.workflow or default_workflow()
        workflow_validation = validate_workflow(self.workflow)
        if not workflow_validation.valid:
            self.workflow = default_workflow()
            workflow_validation = validate_workflow(self.workflow)
        self.decision_point = proposal.decision_point or default_decision_point()
        self.provider_metadata = {
            **proposal.metadata(),
            "workflow_valid": workflow_validation.valid,
            "workflow_warnings": list(workflow_validation.warnings),
        }
        self.events.append(
            BranchNotebookEvent("proposal_ready", payload={**self.provider_metadata})
        )
        self.events.append(BranchNotebookEvent("prompt_submitted", payload={"prompt": request}))
        self.events.append(
            BranchNotebookEvent(
                "cells_proposed",
                payload={
                    "branch_ids": [branch.id for branch in self.experiment.branches],
                    "cell_count": sum(len(branch.cells) for branch in self.experiment.branches),
                },
            )
        )
        return self.experiment

    def _provider_request(self, request: str) -> str:
        if not self.context_names:
            return request
        names = ", ".join(self.context_names)
        descriptions = "; ".join(self.context_descriptions)
        return (
            f"{request}\n\n"
            f"Available notebook context variables: {names}. "
            f"Context schema: {descriptions}. "
            "Use these existing variables directly; do not reload them from files."
        )

    def request_revision(self) -> None:
        self._require_experiment()
        self.events.append(BranchNotebookEvent("plan_revision_requested"))

    def approve(self) -> BranchExperiment:
        experiment = self._require_experiment()
        experiment.approve()
        self.events.append(BranchNotebookEvent("approved"))
        return experiment

    def select(self, branch_id: str) -> ImplementationBranch:
        experiment = self._require_experiment()
        branch = experiment.select(branch_id)
        self.events.append(BranchNotebookEvent("branch_selected", payload={"branch_id": branch.id}))
        return branch

    def fork(self, branch_id: str, *, label: str, hypothesis: str) -> ImplementationBranch:
        experiment = self._require_experiment()
        fork = experiment.fork(branch_id, label=label, hypothesis=hypothesis)
        self.events.append(
            BranchNotebookEvent(
                "branch_forked",
                payload={"parent_id": branch_id, "branch_id": fork.id},
            )
        )
        return fork

    def execute_selected(self) -> ImplementationBranch:
        """Execute the selected branch through the configured adapter.

        The default adapter records intent only. A notebook can explicitly
        supply ``IPythonKernelExecutor`` after reviewing the proposed cells.
        """

        experiment = self._require_experiment()
        if not experiment.approved:
            raise RuntimeError("Approve the proposed cells before execution")
        if experiment.selected_branch_id is None:
            raise RuntimeError("Select a branch before execution")

        branch = experiment.select(experiment.selected_branch_id)
        shared_context = tuple(
            {
                *self.context_names,
                *(
                    output
                    for cell in self.workflow
                    for output in cell.outputs
                    if output.isidentifier()
                ),
                *(
                    input_name
                    for cell in branch.cells
                    for input_name in cell.inputs
                    if input_name.isidentifier()
                ),
            }
        )
        validation = validate_workflow(branch.cells, context_names=shared_context)
        if not validation.valid:
            raise RuntimeError("Notebook execution contract failed: " + "; ".join(validation.errors))
        executed = False
        for cell in branch.cells:
            cell.status = "running"
            try:
                result = self.executor.execute(cell.code)
            except Exception as error:
                cell.status = "error"
                cell.output_summary = str(error)
                self.events.append(
                    BranchNotebookEvent(
                        "execution_failed",
                        payload={
                            "branch_id": branch.id,
                            "cell_id": cell.id,
                            "error": str(error),
                        },
                    )
                )
                raise
            cell.status = "complete"
            cell.output_summary = result.summary
            executed = executed or result.executed
        self.events.append(
            BranchNotebookEvent(
                "execution_recorded",
                payload={
                    "branch_id": branch.id,
                    "cell_ids": [cell.id for cell in branch.cells],
                    "executed": executed,
                },
            )
        )
        return branch

    def execute_parallel(self, branch_ids: list[str] | None = None) -> dict[str, ImplementationBranch]:
        """Execute approved branches concurrently in isolated kernel sessions."""

        experiment = self._require_experiment()
        if not experiment.approved:
            raise RuntimeError("Approve the proposed cells before execution")
        if self.branch_executor is None:
            raise RuntimeError("Configure an isolated branch executor for parallel execution")

        requested = branch_ids or [branch.id for branch in experiment.branches]
        branches = [experiment.select(branch_id) for branch_id in requested]
        shared_context = tuple(
            {
                *self.context_names,
                *(
                    output
                    for cell in self.workflow
                    for output in cell.outputs
                    if output.isidentifier()
                ),
                *(
                    input_name
                    for branch in branches
                    for cell in branch.cells
                    for input_name in cell.inputs
                    if input_name.isidentifier()
                ),
            }
        )
        invalid = {
            branch.id: validate_workflow(branch.cells, context_names=shared_context)
            for branch in branches
        }
        failures = [
            f"{branch_id}: {'; '.join(result.errors)}"
            for branch_id, result in invalid.items()
            if not result.valid
        ]
        if failures:
            raise RuntimeError("Notebook execution contract failed: " + " | ".join(failures))
        for branch in branches:
            for cell in branch.cells:
                cell.status = "running"
        self.events.append(
            BranchNotebookEvent(
                "parallel_execution_started",
                payload={"branch_ids": [branch.id for branch in branches]},
            )
        )

        # A branch executor owns the kernel boundary. Threads only coordinate
        # independent kernels; they never share the current notebook kernel.
        from concurrent.futures import ThreadPoolExecutor

        def run(branch: ImplementationBranch) -> tuple[str, list[Any]]:
            return branch.id, self.branch_executor.execute_branch(branch.cells)

        results: dict[str, ImplementationBranch] = {}
        with ThreadPoolExecutor(max_workers=max(1, len(branches))) as pool:
            futures = [pool.submit(run, branch) for branch in branches]
            for branch, future in zip(branches, futures):
                try:
                    _, cell_results = future.result()
                except Exception as error:
                    for cell in branch.cells:
                        if cell.status != "complete":
                            cell.status = "error"
                            cell.output_summary = str(error)
                    self.events.append(
                        BranchNotebookEvent(
                            "execution_failed",
                            payload={"branch_id": branch.id, "error": str(error)},
                        )
                    )
                    raise
                for cell, result in zip(branch.cells, cell_results):
                    cell.status = "complete"
                    cell.output_summary = result.summary
                results[branch.id] = branch

        self.events.append(
            BranchNotebookEvent(
                "parallel_execution_completed",
                payload={"branch_ids": list(results), "executed": True},
            )
        )
        return results

    def snapshot(self) -> dict[str, Any]:
        return self.view_state() | {
            "events": [event.to_dict() for event in self.events],
        }

    def view_state(self) -> dict[str, Any]:
        """Return the read-only projection consumed by the Figma-derived view."""

        return {
            "experiment": self.experiment.to_dict() if self.experiment else None,
            "plan": getattr(self, "plan", None),
            "workflow": [cell.__dict__ for cell in getattr(self, "workflow", [])],
            "decision_point": getattr(self, "decision_point", default_decision_point()),
            "artifacts": getattr(self, "artifacts", []),
            "provider": dict(self.provider_metadata),
        }

    def _require_experiment(self) -> BranchExperiment:
        if self.experiment is None:
            raise RuntimeError("Generate cells from a global prompt first")
        return self.experiment


class BranchNotebookView:
    """Notebook view for the MVC branch condition."""

    @staticmethod
    def render_html(experiment: BranchExperiment | None, status: str = "") -> str:
        if experiment is None:
            return "<p style='color:#6b6b78'>Start with one natural-language request.</p>"

        cards = []
        for branch in experiment.branches:
            cells = "".join(
                "<li><strong>{title}</strong> · {cell_status}<br><small>{purpose}</small>{output}</li>".format(
                    title=_escape(cell.title),
                    cell_status=_escape(cell.status),
                    purpose=_escape(cell.purpose),
                    output=(
                        f"<br><small style='color:#16845b'>{_escape(cell.output_summary)}</small>"
                        if cell.output_summary
                        else ""
                    ),
                )
                for cell in branch.cells
            )
            selected = branch.id == experiment.selected_branch_id
            parent = f" · fork of {_escape(branch.parent_id)}" if branch.parent_id else ""
            cards.append(
                """
                <article style="border:1px solid {border};border-radius:10px;padding:14px;min-width:280px;background:#fff">
                  <div style="font-size:11px;color:#6b6b78;text-transform:uppercase;letter-spacing:.06em">{state} · {branch_id}{parent}</div>
                  <h4 style="margin:6px 0">{label}</h4>
                  <p style="margin:0 0 10px;color:#4c4c59">{hypothesis}</p>
                  <ol style="padding-left:20px;margin:0">{cells}</ol>
                </article>
                """.format(
                    border="#5b4bb7" if selected else "#d9d9e3",
                    state=_escape("selected" if selected else branch.status),
                    branch_id=_escape(branch.id),
                    parent=parent,
                    label=_escape(branch.label),
                    hypothesis=_escape(branch.hypothesis),
                    cells=cells,
                )
            )
        approval = "Approved for execution" if experiment.approved else "Awaiting approval"
        return """
        <section style="font-family:system-ui;max-width:800px;border:1px solid #d9d9e3;border-radius:14px;padding:20px;background:#f8f8fb">
          <div style="font-size:12px;color:#5b4bb7;text-transform:uppercase;letter-spacing:.08em">Global prompt · {approval}</div>
          <h3 style="margin:8px 0 6px">{request}</h3>
          <p style="margin:0 0 14px;color:#5f606c">Generated cells remain inspectable and unexecuted until approval. Branches can be selected or forked without mutating their source.</p>
          <div style="display:flex;gap:12px;flex-wrap:wrap">{cards}</div>
          <p style="margin:14px 0 0;color:#5f606c">{status}</p>
        </section>
        """.format(
            approval=approval,
            request=_escape(experiment.request),
            cards="".join(cards),
            status=_escape(status),
        )

    @staticmethod
    def render_figma_html(state: dict[str, Any], status: str = "") -> str:
        """Render the selected Figma exploration screen as notebook HTML."""

        experiment = state.get("experiment")
        plan = state.get("plan")
        plan_html = ""
        if plan:
            steps = "".join(
                f"<li><span class='step-dot'>{index}</span><span>{_escape(step)}</span></li>"
                for index, step in enumerate(plan["steps"], 1)
            )
            plan_html = f"""
            <section class='panel plan-panel'>
              <div class='panel-top'><span class='eyebrow'>{_escape(plan['status'])}</span><span class='chip'>Human review required</span></div>
              <h2>{_escape(plan['title'])}</h2>
              <p class='muted'>The notebook will expose each implementation step before it can affect the kernel.</p>
              <ol class='plan-steps'>{steps}</ol>
            </section>
            """

        branch_html = ""
        output_html = ""
        if experiment:
            cards = []
            for branch in experiment["branches"]:
                selected = branch["id"] == experiment.get("selected_branch_id")
                cell_rows = "".join(
                    f"<div class='cell-row'><span class='cell-state'>{_escape(cell['status'])}</span><span><strong>{_escape(cell['title'])}</strong><small>{_escape(cell['purpose'])}</small></span></div>"
                    for cell in branch["cells"]
                )
                cards.append(
                    f"""
                    <article class='branch-card {'selected' if selected else ''}'>
                      <div class='branch-meta'><span>{'SELECTED' if selected else 'PROPOSED'}</span><span>{_escape(branch['id'])}</span></div>
                      <h3>{_escape(branch['label'])}</h3>
                      <p>{_escape(branch['hypothesis'])}</p>
                      <div class='cell-list'>{cell_rows}</div>
                    </article>
                    """
                )
            branch_html = f"""
            <section class='section-block'>
              <div class='section-heading'><div><span class='eyebrow'>IMPLEMENTATION BRANCHES</span><h2>Several ways to answer the same intent</h2></div><span class='chip'>{len(experiment['branches'])} alternatives</span></div>
              <div class='branch-grid'>{''.join(cards)}</div>
            </section>
            """
            output_html = """
            <section class='section-block'>
              <div class='section-heading'><div><span class='eyebrow'>YOUR EXPLORATION</span><h2>Results stay attached to the decision</h2></div></div>
              <div class='artifact-grid'>
                <article class='artifact-card'><div class='artifact-label'>BAR CHART · PREVIEW</div><h3>Retention by support contacts</h3><div class='bars'><i style='height:22%'></i><i style='height:38%'></i><i style='height:52%'></i><i style='height:70%'></i><i style='height:86%'></i></div><small>Generated output remains linked to its selected branch.</small></article>
                <article class='artifact-card trace-card'><div class='artifact-label'>DOCUMENTATION</div><h3>Decision trace</h3><div class='trace-line'><b>01</b><span>Request captured</span></div><div class='trace-line'><b>02</b><span>Branches proposed</span></div><div class='trace-line'><b>03</b><span>Approval recorded</span></div><small>Assumptions, provenance, and revisions remain inspectable.</small></article>
              </div>
            </section>
            """

        prompt_value = _escape(experiment["request"]) if experiment else "Describe what you want to understand in natural language."
        status_html = f"<div class='status-line'>{_escape(status) if status else 'The user remains in control of what becomes executable.'}</div>"
        return f"""
        <style>
          .aif-shell {{ font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif; color:#24242d; background:#f8f8fb; border:1px solid #e5e5ee; border-radius:18px; overflow:hidden; display:flex; max-width:1180px; min-height:690px; box-shadow:0 12px 32px rgba(40,40,70,.08); }}
          .aif-side {{ width:190px; background:#fff; border-right:1px solid #e5e5ee; padding:26px 18px; flex:0 0 190px; }}
          .aif-brand {{ font-size:12px; font-weight:800; letter-spacing:.11em; color:#5b5ce2; margin-bottom:34px; }}
          .aif-nav {{ color:#777884; font-size:13px; padding:11px 12px; border-radius:8px; margin:4px 0; }} .aif-nav.active {{ background:#f0efff; color:#4b46bb; font-weight:700; }}
          .aif-main {{ flex:1; padding:34px 42px 42px; }}
          .eyebrow,.artifact-label {{ color:#5b5ce2; font-size:10px; letter-spacing:.12em; font-weight:800; }}
          h1 {{ font-size:30px; letter-spacing:-.03em; margin:7px 0 7px; }} h2 {{ font-size:18px; letter-spacing:-.02em; margin:7px 0; }} h3 {{ font-size:14px; margin:8px 0; }} p {{ font-size:13px; line-height:1.5; }} .muted,small {{ color:#777884; }}
          .subtitle {{ color:#6d6e79; margin:0 0 24px; font-size:14px; }} .panel {{ background:#fff; border:1px solid #e4e4ed; border-radius:14px; padding:22px; margin:18px 0; }}
          .prompt-preview {{ border-left:3px solid #f36b9d; padding:13px 16px; background:#fcfbff; color:#444553; font-size:14px; }} .panel-top,.section-heading,.branch-meta {{ display:flex; justify-content:space-between; align-items:center; gap:12px; }}
          .chip {{ background:#f1f0ff; color:#514fc1; border-radius:99px; padding:5px 9px; font-size:10px; font-weight:700; }} .plan-steps {{ list-style:none; padding:0; margin:18px 0 0; display:grid; gap:10px; }} .plan-steps li {{ display:flex; align-items:center; gap:10px; font-size:13px; }} .step-dot {{ color:#5b5ce2; background:#eeedff; width:22px; height:22px; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; font-size:11px; font-weight:700; }}
          .section-block {{ margin:28px 0; }} .branch-grid,.artifact-grid {{ display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; margin-top:14px; }} .branch-card,.artifact-card {{ background:#fff; border:1px solid #e4e4ed; border-radius:12px; padding:17px; }} .branch-card.selected {{ border:2px solid #5b5ce2; padding:16px; background:#fbfaff; }} .branch-meta {{ color:#858692; font-size:10px; letter-spacing:.08em; }} .branch-card p {{ color:#62636e; margin:6px 0 15px; }} .cell-list {{ display:grid; gap:8px; }} .cell-row {{ display:flex; gap:8px; border-top:1px solid #eeeeF4; padding-top:9px; font-size:12px; }} .cell-row small {{ display:block; margin-top:2px; font-size:11px; }} .cell-state {{ color:#16845b; font-size:9px; font-weight:800; text-transform:uppercase; min-width:58px; }} .artifact-card {{ min-height:150px; }} .bars {{ height:72px; display:flex; align-items:end; gap:8px; margin:14px 0 10px; }} .bars i {{ display:block; width:26px; background:#6968ed; border-radius:4px 4px 0 0; }} .trace-card {{ background:#fdf2f8; border-color:#f4d6e5; }} .trace-line {{ display:flex; gap:10px; margin:10px 0; font-size:12px; }} .trace-line b {{ color:#d94b8a; }} .status-line {{ margin-top:16px; color:#646570; font-size:12px; }}
        </style>
        <div class='aif-shell'><aside class='aif-side'><div class='aif-brand'>AI-FIRST<br>NOTEBOOK</div><div class='aif-nav'>Overview</div><div class='aif-nav active'>Explorations</div><div class='aif-nav'>Documentation</div><div class='aif-nav'>Settings</div></aside><main class='aif-main'><span class='eyebrow'>AI-FIRST NOTEBOOK</span><h1>Explore your data</h1><p class='subtitle'>Describe what you want to understand. The notebook will show its plan before it acts.</p><section class='panel'><span class='eyebrow'>WHAT WOULD YOU LIKE TO EXPLORE?</span><div class='prompt-preview'>{prompt_value}</div></section>{plan_html}{branch_html}{output_html}{status_html}</main></div>
        """


class BranchNotebookController:
    """Connect notebook controls to the branch model and view."""

    def __init__(self, model: BranchNotebookModel) -> None:
        self.model = model
        self.view = BranchNotebookView()
        self.status = ""
        self.controls: dict[str, Any] = {}

    # Controller commands are intentionally usable without ipywidgets. The
    # notebook controls below are only one input device for these transitions.
    def submit_prompt(self, request: str) -> BranchExperiment:
        experiment = self.model.generate(request)
        self.model.select(experiment.branches[0].id)
        return experiment

    def approve_plan(self) -> BranchExperiment:
        return self.model.approve()

    def revise_plan(self) -> None:
        self.model.request_revision()

    def select_branch(self, branch_id: str) -> ImplementationBranch:
        return self.model.select(branch_id)

    def fork_selected(self, branch_id: str) -> ImplementationBranch:
        experiment = self.model.experiment
        if experiment is None:
            raise RuntimeError("Generate cells from a global prompt first")
        source = next(item for item in experiment.branches if item.id == branch_id)
        return self.model.fork(
            branch_id,
            label=f"Fork of {source.label}",
            hypothesis=f"A revised variant of {source.hypothesis.lower()}",
        )

    def run_selected(self) -> ImplementationBranch:
        return self.model.execute_selected()

    def mount_minimalist(self) -> "BranchNotebookController":
        """Mount the selected Figma minimalist storyboard in a notebook.

        The first state intentionally contains only the Jupyter top bar and a
        single global prompt. Real ipywidgets are placed inside the prompt
        surface; generated cells and branch cards appear in the same canvas
        after the user submits the prompt.
        """

        try:
            import ipywidgets as widgets
            from IPython.display import HTML, display
        except ImportError as error:
            raise RuntimeError(
                "Install the notebook extras with `pip install -e '.[notebook]'`."
            ) from error

        prompt = widgets.Text(
            value="",
            placeholder="What would you like to understand?",
            layout=widgets.Layout(width="390px", height="30px"),
        )
        send = widgets.Button(
            description="SEND",
            button_style="primary",
            layout=widgets.Layout(width="86px", height="22px", margin="14px 0 0 0"),
        )
        send.add_class("aif-minimal-send")
        prompt.add_class("aif-minimal-input")
        status = widgets.HTML()
        body = widgets.HTML()
        annotation = widgets.HTML()
        approve = widgets.Button(
            description="Approve",
            layout=widgets.Layout(width="92px", height="26px", display="none"),
        )
        parallel = widgets.Button(
            description="Run branches",
            layout=widgets.Layout(width="118px", height="26px", display="none"),
        )
        branch = widgets.Dropdown(
            options=[],
            description="",
            layout=widgets.Layout(width="210px", height="26px", display="none"),
        )
        actions = widgets.HBox([approve, branch, parallel], layout=widgets.Layout(gap="8px"))

        style = widgets.HTML(
            """
            <style>
              .aif-minimal-shell { font-family: Inter, ui-sans-serif, system-ui, sans-serif; color: #212630; width: 685px; border: 1px solid #d1dbe8; border-radius: 14px; overflow: hidden; background: #fff; }
              .aif-minimal-shell .widget-text input { border: 0 !important; box-shadow: none !important; color: #212630 !important; font-size: 10px !important; padding: 0 !important; background: transparent !important; }
              .aif-minimal-shell .aif-minimal-send button { background: #336eb2 !important; border: 0 !important; border-radius: 11px !important; color: #fff !important; font-size: 9px !important; font-weight: 500 !important; box-shadow: none !important; }
              .aif-minimal-shell .widget-button { box-shadow: none; }
              .aif-minimal-shell .aif-minimal-input { margin: 8px 0 0 0 !important; }
            </style>
            """
        )
        topbar = widgets.HTML(
            """
            <div style='height:42px;background:#f0f5fa;display:flex;align-items:center;padding:0 16px;box-sizing:border-box;font-size:10px'>
              <strong style='font-size:13px;color:#336eb2;width:79px'>Jupyter</strong>
              <span style='font-weight:500;color:#212630;width:216px'>customer_retention.ipynb</span>
              <span style='height:1px;width:1px;background:#d1dbe8;margin-right:17px'></span>
              <span style='color:#667080;width:162px'>Python 3 (ipykernel)</span>
              <span style='color:#c7871f;width:84px'><span style='color:#c7871f'>●</span> Idle</span>
              <span style='background:#e8f2ff;color:#336eb2;border-radius:11px;padding:6px 9px;font-weight:500'>Minimal view</span>
            </div>
            """
        )
        prompt_label = widgets.HTML(
            "<div style='font-size:10px;font-weight:600;color:#667080;padding-bottom:9px'>01 · Global prompt</div>"
        )
        prompt_box = widgets.HBox(
            [
                widgets.VBox(
                    [
                        widgets.HTML("<div style='font-size:9px;font-weight:600;color:#667080'>GLOBAL PROMPT</div>"),
                        prompt,
                    ],
                    layout=widgets.Layout(width="384px", padding="9px 0 0 16px"),
                ),
                send,
            ],
            layout=widgets.Layout(
                width="500px",
                height="56px",
                border="1px solid #d1dbe8",
                border_radius="10px",
                margin="0",
            ),
        )
        prompt_panel = widgets.VBox(
            [prompt_label, prompt_box],
            layout=widgets.Layout(width="500px", margin="0 auto"),
        )
        canvas = widgets.VBox(
            [
                topbar,
                widgets.VBox(
                    [
                        prompt_panel,
                        body,
                        actions,
                        annotation,
                    ],
                    layout=widgets.Layout(width="500px", min_height="450px", margin="0 auto", padding="10px 0 22px"),
                ),
            ],
            layout=widgets.Layout(width="685px", min_height="492px"),
        )
        shell = widgets.VBox([style, canvas], layout=widgets.Layout(width="685px"))
        shell.add_class("aif-minimal-shell")
        self.controls = {
            "prompt": prompt,
            "send": send,
            "approve": approve,
            "branch": branch,
            "parallel": parallel,
            "status": status,
            "body": body,
            "annotation": annotation,
        }

        def render() -> None:
            experiment = self.model.experiment
            if experiment is None:
                body.value = "<div style='font-size:11px;color:#667080;margin-top:30px'>The notebook is ready for a question.</div>"
                annotation.value = (
                    "<div style='background:#f0f5fa;border-radius:7px;padding:7px 12px;margin-top:248px;font-size:9px'>"
                    "<strong>Start with one question</strong><br><span style='color:#667080;font-size:8px'>The notebook opens with a single global prompt and no competing controls.</span></div>"
                )
                return

            cards = []
            for item in experiment.branches:
                cell_lines = "".join(
                    f"<div style='font-size:9px;color:#667080;border-top:1px solid #edf1f5;padding-top:6px;margin-top:6px'><strong style='color:#212630'>{_escape(cell.title)}</strong><br>{_escape(cell.code)}</div>"
                    for cell in item.cells
                )
                selected = item.id == experiment.selected_branch_id
                cards.append(
                    f"<div style='width:232px;min-height:92px;border:1px solid {'#336eb2' if selected else '#d1dbe8'};border-radius:9px;padding:10px;box-sizing:border-box;background:{'#f7fbff' if selected else '#fff'}'>"
                    f"<div style='font-size:9px;font-weight:600;color:#212630'>{_escape(item.label)}</div>"
                    f"<div style='font-size:9px;color:#667080;margin-top:4px'>{_escape(item.hypothesis)}</div>{cell_lines}</div>"
                )
            body.value = (
                f"<div style='font-size:10px;font-weight:600;color:#667080;margin-top:16px'>02 · Cells and implementation branches · {len(experiment.branches)} alternatives</div>"
                f"<div style='display:flex;gap:12px;flex-wrap:wrap;margin-top:10px'>{''.join(cards)}</div>"
            )
            annotation.value = "<div style='background:#f0f5fa;border-radius:7px;padding:7px 12px;margin-top:18px;font-size:9px'><strong>Review before execution</strong><br><span style='color:#667080;font-size:8px'>Each branch remains inspectable and isolated from the others.</span></div>"

        def submit(_button: Any) -> None:
            try:
                experiment = self.submit_prompt(prompt.value)
            except (ProviderError, ValueError) as error:
                status.value = f"<div style='color:#b42318;font-size:10px'>{_escape(str(error))}</div>"
                return
            branch.options = [(item.label, item.id) for item in experiment.branches]
            branch.value = experiment.branches[0].id
            approve.layout.display = "block"
            branch.layout.display = "block"
            status.value = "<div style='color:#336eb2;font-size:10px'>Proposal ready · inspect the generated branches.</div>"
            render()

        def approve_plan(_button: Any) -> None:
            self.approve_plan()
            parallel.layout.display = "block" if self.model.branch_executor else "none"
            approve.layout.display = "none"
            status.value = "<div style='color:#16845b;font-size:10px'>Approved · branches are ready to run.</div>"
            render()

        def select_branch(change: dict[str, Any]) -> None:
            if change.get("new") and self.model.experiment:
                self.select_branch(change["new"])
                render()

        def run_parallel(_button: Any) -> None:
            try:
                results = self.model.execute_parallel()
                status.value = f"<div style='color:#16845b;font-size:10px'>Executed {len(results)} branches in isolated kernels.</div>"
            except RuntimeError as error:
                status.value = f"<div style='color:#b42318;font-size:10px'>{_escape(str(error))}</div>"
            render()

        send.on_click(submit)
        approve.on_click(approve_plan)
        branch.observe(select_branch, names="value")
        parallel.on_click(run_parallel)
        display(shell)
        render()
        return self

    def mount(self) -> "BranchNotebookController":
        try:
            import ipywidgets as widgets
            from IPython.display import HTML, display
        except ImportError as error:
            raise RuntimeError(
                "Install the notebook extras with `pip install -e '.[notebook]'`."
            ) from error

        prompt = widgets.Textarea(
            value="Find factors related to customer retention and show several implementation approaches.",
            description="Prompt",
            layout=widgets.Layout(width="100%", height="90px"),
        )
        generate = widgets.Button(description="Generate cells", button_style="primary")
        approve = widgets.Button(description="Approve plan", disabled=True)
        revise = widgets.Button(description="Revise plan", disabled=True)
        branch = widgets.Dropdown(options=[], description="Branch", disabled=True, layout=widgets.Layout(width="360px"))
        fork = widgets.Button(description="Fork selected", disabled=True)
        execute = widgets.Button(description="Run selected branch", disabled=True)
        parallel = widgets.Button(description="Run branches in parallel", disabled=True)
        status = widgets.HTML("<span style='color:#6b6b78'>Start with one natural-language request.</span>")
        output = widgets.Output()
        self.controls = {
            "prompt": prompt,
            "generate": generate,
            "approve": approve,
            "revise": revise,
            "branch": branch,
            "fork": fork,
            "execute": execute,
            "parallel": parallel,
            "status": status,
            "output": output,
        }

        def render() -> None:
            with output:
                output.clear_output(wait=True)
                display(HTML(self.view.render_figma_html(self.model.view_state(), self.status)))

        def update_status(message: str, color: str = "#5b4bb7") -> None:
            self.status = message
            status.value = f"<span style='color:{color}'>{_escape(message)}</span>"
            render()

        def generate_cells(_button: Any) -> None:
            try:
                experiment = self.submit_prompt(prompt.value)
            except ValueError as error:
                update_status(str(error), "#b42318")
                return
            branch.options = [(item.label, item.id) for item in experiment.branches]
            branch.value = experiment.branches[0].id
            branch.disabled = False
            approve.disabled = False
            revise.disabled = False
            fork.disabled = False
            execute.disabled = True
            parallel.disabled = True
            update_status("Cells proposed · review branches before approval.")

        def approve_plan(_button: Any) -> None:
            self.approve_plan()
            approve.disabled = True
            execute.disabled = self.model.experiment.selected_branch_id is None
            parallel.disabled = self.model.branch_executor is None
            update_status("Approved · select a branch to make execution available.", "#16845b")

        def revise_plan(_button: Any) -> None:
            self.revise_plan()
            update_status("Revision requested · change the global prompt and generate a new proposal.")

        def select_branch(change: dict[str, Any]) -> None:
            if change.get("new") is None or self.model.experiment is None:
                return
            self.select_branch(change["new"])
            execute.disabled = not self.model.experiment.approved
            update_status(f"Selected {change['new']} · source branch remains preserved.")

        def fork_branch(_button: Any) -> None:
            if branch.value is None or self.model.experiment is None:
                return
            forked = self.fork_selected(branch.value)
            branch.options = [(item.label, item.id) for item in self.model.experiment.branches]
            branch.value = forked.id
            self.select_branch(forked.id)
            update_status("Fork created · the source branch remains unchanged.")

        def run_branch(_button: Any) -> None:
            try:
                selected = self.run_selected()
            except RuntimeError as error:
                update_status(str(error), "#b42318")
                return
            executed = self.model.events[-1].payload.get("executed", False)
            message = f"Executed {selected.label} in the current notebook kernel." if executed else f"Execution recorded for {selected.label}; generated code was not run."
            update_status(message, "#16845b")

        def run_parallel(_button: Any) -> None:
            try:
                results = self.model.execute_parallel()
            except RuntimeError as error:
                update_status(str(error), "#b42318")
                return
            update_status(
                f"Executed {len(results)} branches in isolated kernels; compare their outputs below.",
                "#16845b",
            )

        generate.on_click(generate_cells)
        approve.on_click(approve_plan)
        revise.on_click(revise_plan)
        branch.observe(select_branch, names="value")
        fork.on_click(fork_branch)
        execute.on_click(run_branch)
        parallel.on_click(run_parallel)
        display(
            widgets.VBox(
                [
                    widgets.HTML(
                        "<h3 style='margin:0'>AI-first notebook</h3>"
                        "<p style='margin:4px 0 12px;color:#5f606c'>"
                        "One global prompt becomes inspectable, branchable notebook cells.</p>"
                    ),
                    prompt,
                    widgets.HBox([generate, revise, approve], layout=widgets.Layout(gap="8px")),
                    widgets.HBox([branch, fork, execute, parallel], layout=widgets.Layout(gap="8px")),
                    status,
                    output,
                ],
                layout=widgets.Layout(border="1px solid #d9d9e3", padding="16px", width="840px"),
            )
        )
        render()
        return self


def _escape(value: Any) -> str:
    return str(value).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
