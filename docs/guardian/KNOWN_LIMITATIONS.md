# Known limitations — inventory MVP

- This is an inventory viewer, not an endpoint guard. It cannot block reads,
  writes, applications, network traffic, or remote-control software.
- There is no local agent, Ollama connection, policy broker, or frontier-model
  integration. Policy is not configured; enforcement is not verified.
- Deny-by-default is a documented requirement for future broker operations,
  not an OS-backed guarantee in this MVP.
- The browser cannot inspect its host computer. Data is only as current and
  complete as the user's explicit import.
- The Windows exporter is supplied for review and has not been executed or
  runtime-verified on Windows in this project environment.
- The exporter reports per-process privilege as `Unknown`; it does not inspect
  process tokens.
- Network collection depends on available Windows cmdlets and permissions.
  UDP endpoints do not have a remote peer in this snapshot.
- Signer status covers only files for which Windows can read Authenticode
  metadata. `Unknown` is not equivalent to trusted.
- Scheduled task actions are reduced to executable paths; arguments and
  triggers are omitted. Startup commands are likewise reduced to the
  executable path.
- The local-account list is limited to local users. Group reporting checks the
  built-in Administrators group only; it is not a complete privilege graph.
- Browser storage is not encrypted and should not be treated as a protected
  evidence store.
- Poltergeist and LockerPhycer source code is not present in this project and
  has not been reviewed or reused.
