# Inventory MVP architecture

## Components

- **Inventory web app:** a browser-only React interface. It accepts an
  owner-selected JSON file, validates it, retains only documented fields, and
  stores the result in browser local storage.
- **Windows metadata exporter:** an optional PowerShell script the owner can
  review and run on an authorized Windows device. It asks for confirmation and
  writes a version-1 inventory snapshot to standard output.
- **Manual owner notes:** protected-location labels and access-tool/connector
  notes are entered directly in the browser and stored locally. They are not
  discovery results or enforced policy.

There is no inventory API, database write path, background service, listener,
browser extension, scheduled task, driver, or remote-management channel in the
MVP. The API server in the workspace is not used by this app.

## Trust boundaries

The exporter does not trust or execute values found in system metadata. It
omits command-line arguments and does not run discovered executables. The web
app treats the imported file as untrusted input, enforces a size and row limit,
validates the version and fields, and drops fields outside the allowlist.

The MVP does not enforce filesystem, application, network, or account policy.
Those boundaries remain the responsibility of supported Windows controls and
must not be inferred from a dashboard status.
