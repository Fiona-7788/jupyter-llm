PYTHON ?= python3
JUPYTER ?= jupyter
NPM ?= npm
VENV ?= .venv
VENV_BIN := $(VENV)/bin

.PHONY: local-setup local-build test local local-live clean-local

local-setup:
	$(PYTHON) -m venv $(VENV)
	$(VENV_BIN)/python -m pip install --upgrade pip
	$(VENV_BIN)/python -m pip install -e ".[notebook,local]"
	$(NPM) --prefix labextension ci
	$(NPM) --prefix labextension run build
	$(VENV_BIN)/$(JUPYTER) labextension develop ./labextension --overwrite

local-build:
	$(NPM) --prefix labextension run build
	$(VENV_BIN)/$(JUPYTER) labextension develop ./labextension --overwrite

test:
	$(PYTHON) -m pytest -q

local:
	$(VENV_BIN)/$(JUPYTER) lab notebooks/ai_first_blank.ipynb

local-live:
	if test -f .env; then set -a; . ./.env; set +a; fi; AI_FIRST_DISABLE_DETERMINISTIC=true $(VENV_BIN)/$(JUPYTER) lab notebooks/ai_first_blank.ipynb

clean-local:
	rm -rf $(VENV)
