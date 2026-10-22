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

## Future role separation

The current version has no local AI agent and no policy broker. If added later,
the inventory UI may share only fields the owner explicitly selects and
redacts; a local model may explain those fields but cannot authorize
operations. Frontier models have no endpoint-access or security-authority
role. Only a separate, narrow broker may check explicit owner-approved
operations against an allowlist, and the operating system or protected resource
must enforce the decision.

For a future Ollama integration, local-only mode, downloaded approved models,
and no cloud fallback must be enforced and verified in configuration and
runtime behavior. A prompt or an environment variable by itself is not an
endpoint security boundary. No Ollama integration or model call exists in this
MVP.
