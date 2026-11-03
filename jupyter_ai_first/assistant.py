"""A small, inspectable AI-first notebook assistant.

The module is deliberately usable without a live model. That makes the first
interaction studies reproducible and lets us compare the interface before we
commit to a particular provider or model.
"""

from __future__ import annotations

import json
import os
import textwrap
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any, Iterable

from .branches import BranchExperiment
from .execution import IPythonKernelExecutor, JupyterBranchExecutor, capture_ipython_context
from .mvc import BranchNotebookController, BranchNotebookModel, BranchNotebookView


@dataclass
class Plan:
    """A human-readable execution plan shown before work is performed."""

    goal: str
    steps: list[str]
    assumptions: list[str] = field(default_factory=list)
    risks: list[str] = field(default_factory=list)
    detail_level: str = "beginner"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class RunResult:
    """The trace returned after a plan is approved and run."""

    request: str
    plan: Plan
    summary: str
    artifacts: list[dict[str, Any]]
    implementation: str | None
    created_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    def to_dict(self) -> dict[str, Any]:
        value = asdict(self)
        value["plan"] = self.plan.to_dict()
        return value


class AIFirstAssistant:
    """Plan-first assistant for use from a notebook or Python console.

    If ``OPENAI_API_KEY`` is present and the optional ``openai`` package is
    installed, ``plan`` uses the Responses API. Otherwise it returns a stable
    mock plan. The fallback is useful for UI prototyping and study materials.
    """

    def __init__(self, model: str | None = None, detail_level: str = "beginner"):
        self.model = model or os.getenv("AI_FIRST_MODEL_NAME") or os.getenv("OPENAI_MODEL", "gpt-5")
        self.detail_level = detail_level
        self.history: list[RunResult] = []

    def plan(self, request: str, detail_level: str | None = None) -> Plan:
        level = detail_level or self.detail_level
        live_plan = self._live_plan(request, level)
        if live_plan is not None:
            return live_plan

        return Plan(
            goal=request,
            steps=[
                "Inspect the available notebook data and identify relevant columns or objects.",
                "Choose an analysis or rendering that answers the request.",
                "Run the smallest transformation needed and check the result for obvious errors.",
                "Render the result as an editable, documented notebook artifact.",
            ],
            assumptions=[
                "The relevant data is already available in the current notebook session.",
                "The request is exploratory rather than a final statistical claim.",
            ],
            risks=[
                "The data may contain missing values or ambiguous field names.",
                "A visual pattern should not be treated as causal evidence without further analysis.",
            ],
            detail_level=level,
        )

    def run(
        self,
        request: str,
        *,
        approved: bool = False,
        detail_level: str | None = None,
        implementation: str | None = None,
    ) -> RunResult | Plan:
        """Return a plan until explicitly approved, then create a run trace."""

        proposed = self.plan(request, detail_level=detail_level)
        if not approved:
            return proposed

        result = RunResult(
            request=request,
            plan=proposed,
            summary=(
                "The request was converted into a documented exploratory result. "
                "This placeholder artifact is ready to replace with notebook execution."
            ),
            artifacts=[
                {
                    "type": "rendering",
                    "title": "Exploration result",
                    "description": "A visual result generated from the approved plan.",
                },
                {
                    "type": "documentation",
                    "title": "Decision trace",
                    "description": "Request, plan, assumptions, and risks recorded together.",
                },
            ],
            implementation=implementation,
        )
        self.history.append(result)
        return result

    def experiment(self, request: str, *, approved: bool = False) -> BranchExperiment:
        """Create the first branchable representation of a global prompt.

        The current implementation is deterministic so the interaction can be
        studied without a model endpoint. A future planner can replace
        ``BranchExperiment.mock`` while preserving the notebook/Figma contract.
        """

        experiment = BranchExperiment.mock(request)
        if approved:
            experiment.approve()
        return experiment

    def display(self, value: Plan | RunResult | BranchExperiment) -> Any:
        """Display a compact notebook card, falling back to plain text."""

        try:
            from IPython.display import HTML, display
        except ImportError:
            print(json.dumps(value.to_dict(), indent=2))
            return value

        if isinstance(value, BranchExperiment):
            body = self._experiment_html(value)
        elif isinstance(value, Plan):
            body = self._plan_html(value)
        else:
            body = self._result_html(value)
        display(HTML(body))
        return value

    @staticmethod
    def _experiment_html(experiment: BranchExperiment) -> str:
        model = BranchNotebookModel()
        model.experiment = experiment
        model.plan = {
            "status": "PLAN READY FOR REVIEW",
            "title": "I will compare candidate factors against retention",
            "steps": [
                "Inspect the available customer and retention fields.",
                "Compare relationships using a ranked view.",
                "Check missing values and note uncertainty.",
                "Render the strongest patterns with a written explanation.",
            ],
        }
        return BranchNotebookView.render_figma_html(model.view_state())
        # Retained below as a compact fallback reference for earlier artifacts.
        branches = "".join(
            """
            <article style="border:1px solid #d9d9e3;border-radius:10px;padding:14px;min-width:280px;background:#fff">
              <div style="font-size:11px;color:#6b6b78;text-transform:uppercase;letter-spacing:.06em">{status} · {branch_id}</div>
              <h4 style="margin:6px 0">{label}</h4>
              <p style="margin:0 0 10px;color:#4c4c59">{hypothesis}</p>
              <ol style="padding-left:20px;margin:0">{cells}</ol>
            </article>
            """.format(
                status=_escape(branch.status),
                branch_id=_escape(branch.id),
                label=_escape(branch.label),
                hypothesis=_escape(branch.hypothesis),
                cells="".join(
                    f"<li><strong>{_escape(cell.title)}</strong> · "
                    f"{_escape(cell.status)}<br><small>{_escape(cell.purpose)}</small></li>"
                    for cell in branch.cells
                ),
            )
            for branch in experiment.branches
        )
        approval = "Approved for execution" if experiment.approved else "Proposed · awaiting approval"
        return f"""
        <section style="font-family:system-ui;max-width:760px;border:1px solid #d9d9e3;border-radius:14px;padding:20px;background:#f8f8fb">
          <div style="font-size:12px;color:#5b4bb7;text-transform:uppercase;letter-spacing:.08em">Global prompt · {_escape(approval)}</div>
          <h3 style="margin:8px 0 6px">{_escape(experiment.request)}</h3>
          <p style="margin:0 0 14px;color:#5f606c">Generated cells are grouped into independent implementations. Select, compare, or fork a branch before committing to execution.</p>
          <div style="display:flex;gap:12px;flex-wrap:wrap">{branches}</div>
        </section>
        """

    def widget(self) -> Any:
        """Return an optional ipywidgets control surface for notebook studies."""

        try:
            import ipywidgets as widgets
            from IPython.display import display
        except ImportError as error:
            raise RuntimeError(
                "Install the notebook extras with `pip install -e '.[notebook]'`."
            ) from error

        prompt = widgets.Textarea(
            value="Show me which factors are most related to customer retention.",
            description="Request",
            layout=widgets.Layout(width="100%", height="90px"),
        )
        detail = widgets.Dropdown(
            options=["summary", "beginner", "detailed", "technical"],
            value=self.detail_level if self.detail_level in {"summary", "beginner", "detailed", "technical"} else "beginner",
            description="Detail",
        )
        propose = widgets.Button(description="Propose a plan", button_style="")
        approve = widgets.Button(description="Approve and run", button_style="primary", disabled=True)
        output = widgets.Output()
        state: dict[str, Any] = {}

        def propose_plan(_):
            with output:
                output.clear_output()
                state["request"] = prompt.value.strip()
                state["plan"] = self.run(state["request"], detail_level=detail.value)
                self.display(state["plan"])
            approve.disabled = False

        def approve_plan(_):
            with output:
                output.clear_output()
                result = self.run(
                    state.get("request", prompt.value.strip()),
                    approved=True,
                    detail_level=detail.value,
                )
                self.display(result)

        propose.on_click(propose_plan)
        approve.on_click(approve_plan)
        return widgets.VBox([
            widgets.HTML("<h3 style='margin:0'>AI-first notebook</h3><p>Describe the work, inspect the plan, then approve execution.</p>"),
            prompt,
            detail,
            widgets.HBox([propose, approve]),
            output,
        ], layout=widgets.Layout(border="1px solid #d9d9e3", padding="16px", width="760px"))

    def legacy_branch_widget(self) -> Any:
        """Return the minimalist global-prompt branching surface.

        This is the first runnable version of the recommended rendering: one
        prompt creates inspectable cells in more than one implementation
        branch, then the user approves, selects, or forks the result.
        """

        try:
            import ipywidgets as widgets
            from IPython.display import display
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
        branch = widgets.Dropdown(
            options=[], description="Branch", disabled=True, layout=widgets.Layout(width="360px")
        )
        fork = widgets.Button(description="Fork selected", disabled=True)
        status = widgets.HTML("<span style='color:#6b6b78'>Start with one natural-language request.</span>")
        output = widgets.Output()
        state: dict[str, Any] = {"experiment": None}

        def render() -> None:
            with output:
                output.clear_output(wait=True)
                experiment = state.get("experiment")
                if experiment is not None:
                    self.display(experiment)

        def generate_experiment(_):
            request = prompt.value.strip()
            if not request:
                status.value = "<span style='color:#b42318'>Enter a request first.</span>"
                return
            state["experiment"] = self.experiment(request)
            experiment = state["experiment"]
            branch.options = [(item.label, item.id) for item in experiment.branches]
            branch.value = experiment.branches[0].id
            branch.disabled = False
            approve.disabled = False
            fork.disabled = False
            status.value = "<span style='color:#5b4bb7'>Cells proposed · review the branches before approving execution.</span>"
            render()

        def approve_experiment(_):
            experiment = state.get("experiment")
            if experiment is None:
                return
            experiment.approve()
            status.value = "<span style='color:#16845b'>Approved · branch execution is ready.</span>"
            render()

        def select_branch(change):
            experiment = state.get("experiment")
            if experiment is None or change.get("new") is None:
                return
            experiment.select(change["new"])
            render()

        def fork_branch(_):
            experiment = state.get("experiment")
            if experiment is None or branch.value is None:
                return
            source = next(item for item in experiment.branches if item.id == branch.value)
            forked = experiment.fork(
                branch.value,
                label=f"Fork of {next(item.label for item in experiment.branches if item.id == branch.value)}",
                hypothesis=f"A revised variant of {source.hypothesis.lower()}",
            )
            branch.options = [(item.label, item.id) for item in experiment.branches]
            branch.value = forked.id
            status.value = "<span style='color:#5b4bb7'>Fork created · the source branch remains unchanged.</span>"
            render()

        generate.on_click(generate_experiment)
        approve.on_click(approve_experiment)
        branch.observe(select_branch, names="value")
        fork.on_click(fork_branch)
        display(
            widgets.VBox([
                widgets.HTML(
                    "<h3 style='margin:0'>AI-first notebook</h3>"
                    "<p style='margin:4px 0 12px;color:#5f606c'>"
                    "One global prompt becomes inspectable, branchable notebook cells.</p>"
                ),
                prompt,
                widgets.HBox([generate, approve], layout=widgets.Layout(gap="8px")),
                widgets.HBox([branch, fork], layout=widgets.Layout(gap="8px")),
                status,
                output,
            ], layout=widgets.Layout(border="1px solid #d9d9e3", padding="16px", width="800px"))
        )
        return state

    def branch_widget(
        self,
        *,
        execute_generated: bool = False,
        parallel_branches: bool = False,
        context_names: list[str] | None = None,
    ) -> Any:
        """Mount the MVC global-prompt branch surface.

        ``execute_generated`` is deliberately opt-in. When true, the Run
        button sends approved, selected cells to the current Jupyter kernel;
        it is not a sandbox, so inspect generated code before clicking Run.
        With ``parallel_branches=True``, the additional button starts one
        isolated Jupyter kernel per branch and runs cells in dependency order.
        ``context_names`` explicitly copies selected notebook variables into
        those branch kernels; the entire notebook namespace is never copied.
        """

        executor = IPythonKernelExecutor() if execute_generated else None
        context = capture_ipython_context(context_names) if context_names else None
        branch_executor = (
            JupyterBranchExecutor(bootstrap_code=context.bootstrap_code if context else None)
            if execute_generated and parallel_branches
            else None
        )
        model = BranchNotebookModel(
            executor=executor,
            branch_executor=branch_executor,
            context_names=context_names,
            context_descriptions=context.descriptions if context else None,
        )
        return BranchNotebookController(model).mount()

    def minimalist_widget(
        self,
        *,
        execute_generated: bool = False,
        parallel_branches: bool = False,
        context_names: list[str] | None = None,
    ) -> Any:
        """Mount the Figma minimalist global-prompt storyboard.

        This is the primary visual condition for the notebook experiment. It
        starts with one prompt and progressively reveals cells and branches.
        """

        executor = IPythonKernelExecutor() if execute_generated else None
        context = capture_ipython_context(context_names) if context_names else None
        branch_executor = (
            JupyterBranchExecutor(bootstrap_code=context.bootstrap_code if context else None)
            if execute_generated and parallel_branches
            else None
        )
        model = BranchNotebookModel(
            executor=executor,
            branch_executor=branch_executor,
            context_names=context_names,
            context_descriptions=context.descriptions if context else None,
        )
        return BranchNotebookController(model).mount_minimalist()

    def _live_plan(self, request: str, level: str) -> Plan | None:
        api_key = os.getenv("AI_FIRST_MODEL_API_KEY") or os.getenv("OPENAI_API_KEY")
        base_url = os.getenv("AI_FIRST_MODEL_ENDPOINT")
        if not api_key and not base_url:
            return None
        try:
            from openai import OpenAI
        except ImportError:
            return None

        prompt = textwrap.dedent(
            f"""
            You are the planning layer of an AI-first notebook.
            Create a concise JSON execution plan for this request: {request!r}
            Explanation level: {level}
            Return only valid JSON with keys: steps, assumptions, risks.
            Each value must be an array of strings. Do not execute code.
            """
        ).strip()
        try:
            client_options: dict[str, str] = {}
            if api_key:
                client_options["api_key"] = api_key
            if base_url:
                client_options["base_url"] = base_url
            response = OpenAI(**client_options).responses.create(
                model=self.model,
                input=prompt,
            )
            payload = json.loads(response.output_text)
            return Plan(
                goal=request,
                steps=list(payload.get("steps", [])),
                assumptions=list(payload.get("assumptions", [])),
                risks=list(payload.get("risks", [])),
                detail_level=level,
            )
        except (ValueError, TypeError, KeyError):
            return None

    @staticmethod
    def _plan_html(plan: Plan) -> str:
        steps = "".join(f"<li>{_escape(item)}</li>" for item in plan.steps)
        assumptions = "".join(f"<li>{_escape(item)}</li>" for item in plan.assumptions)
        risks = "".join(f"<li>{_escape(item)}</li>" for item in plan.risks)
        return f"""
        <section style="font-family:system-ui;max-width:720px;border:1px solid #d9d9e3;border-radius:14px;padding:20px;background:#fff">
          <div style="font-size:12px;color:#6b6b78;text-transform:uppercase;letter-spacing:.08em">Proposed plan · {plan.detail_level}</div>
          <h3 style="margin:8px 0 16px">{_escape(plan.goal)}</h3>
          <strong>Steps</strong><ol>{steps}</ol>
          <strong>Assumptions</strong><ul>{assumptions}</ul>
          <strong>Risks to inspect</strong><ul>{risks}</ul>
          <div style="margin-top:16px;padding:10px 12px;background:#f4f1ff;border-radius:8px;color:#4b3e8f">Approve with <code>assistant.run(..., approved=True)</code> to continue.</div>
        </section>
        """

    @staticmethod
    def _result_html(result: RunResult) -> str:
        artifacts = "".join(
            f"<li><strong>{_escape(item['title'])}</strong> — {_escape(item['description'])}</li>"
            for item in result.artifacts
        )
        return f"""
        <section style="font-family:system-ui;max-width:720px;border:1px solid #d9d9e3;border-radius:14px;padding:20px;background:#fff">
          <div style="font-size:12px;color:#16845b;text-transform:uppercase;letter-spacing:.08em">Completed · documented</div>
          <h3 style="margin:8px 0 12px">{_escape(result.request)}</h3>
          <p>{_escape(result.summary)}</p>
          <strong>Artifacts</strong><ul>{artifacts}</ul>
          <details><summary>Show implementation</summary><pre style="white-space:pre-wrap">{_escape(result.implementation or 'Implementation hidden by default.')}</pre></details>
        </section>
        """


def _escape(value: str) -> str:
    return (
        str(value)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )
