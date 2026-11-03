"""Optional IPython magic for the AI-first notebook prototype."""

from .assistant import AIFirstAssistant


def load_ipython_extension(ipython):
    assistant = AIFirstAssistant()
    ipython.user_ns["ai_first"] = assistant

    @ipython.register_cell_magic
    def ai(line, cell):
        """Propose or approve an AI-first notebook plan.

        Usage:
            %%ai
            Explore the distribution of the selected numeric columns.

        Add ``--approve`` to create a result trace after planning.
        """

        approved = "--approve" in line.split()
        request = cell.strip()
        value = assistant.run(request, approved=approved)
        return assistant.display(value)


def unload_ipython_extension(ipython):
    ipython.user_ns.pop("ai_first", None)

