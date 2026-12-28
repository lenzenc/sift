.PHONY: ui

# Build and open the web app. PORT and SIFT_ROOT are passed through if set.
ui: ui/node_modules/.package-lock.json
	cd ui && npm start

# Install dependencies the first time, and again when they change.
ui/node_modules/.package-lock.json: ui/package-lock.json
	cd ui && npm ci
	@touch $@
