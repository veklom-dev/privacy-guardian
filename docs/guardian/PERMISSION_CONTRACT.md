# Permission contract — inventory MVP

The MVP has no privileged broker and accepts no requests to perform actions on
the endpoint. Its only system-facing behavior is the optional, manually run
metadata exporter. The set of operations this app is authorized to perform on
the endpoint is empty; this does not mean Windows access is being blocked.

## Deny-by-default requirement for future components

- Missing, unknown, expired, revoked, altered, or replayed authorization must
  result in denial.
- A denial must be enforced by the actual resource or a narrowly scoped broker,
  not by a model instruction, UI message, or log entry.
- Local models may explain only owner-selected, redacted inventory fields.
  Neither local agents nor frontier models may create, expand, approve, or
  override policy.
- Policy, approvals, evidence, broker binaries, and credentials must not be
  writable by a protected workload.
- A model outage or missing agent identity must not trigger another connector,
  cloud model, or delegated identity as a fallback.

These are requirements for a separately reviewed feature; none are implemented
or verified by the current MVP.

## Exporter behavior

- Requires an explicit confirmation before collection.
- Does not request administrator rights or change its own execution policy.
- Does not install services, drivers, startup entries, certificates, accounts,
  remote listeners, or firewall rules.
- Does not start, stop, or modify discovered processes, services, or tasks.
- Does not access document contents, command-line arguments, browser data, or
  credential values.
- Writes a JSON snapshot to standard output only.

Protected-location labels and access-tool notes in the web app are personal
reference data. They do not grant or deny access and are not connected to an
enforcement component. There are no approval permits in this release.
