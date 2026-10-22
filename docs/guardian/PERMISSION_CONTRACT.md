# Permission contract — inventory MVP

The MVP has no privileged broker and accepts no requests to perform actions on
the endpoint. Its only system-facing behavior is the optional, manually run
metadata exporter.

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
