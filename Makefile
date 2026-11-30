PYTHON ?= python3

.PHONY: serve dev build docker check

serve:
	$(PYTHON) -m http.server 8080 --bind 127.0.0.1

dev:
	cd src && $(PYTHON) -m http.server 8787 --bind 127.0.0.1

build:
	$(PYTHON) src/build_single.py

docker:
	docker build -t nie-juzi .

check:
	node --check src/game.js
	$(PYTHON) src/build_single.py
