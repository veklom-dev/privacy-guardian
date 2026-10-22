# Inventory import format

The first MVP accepts one JSON snapshot at a time. The browser validates and
stores it locally. The optional Windows exporter at
`artifacts/endpoint-bouncer/tools/Collect-EndpointInventory.ps1` writes this
shape to standard output; it does not upload data or write a file itself.

Owner-entered protected-location labels and access-tool notes are stored
separately in the browser. They are not collected by the PowerShell exporter
and are not part of an imported snapshot.

## Top-level fields

- `schemaVersion`: integer `1`
- `collectedAt`: UTC timestamp in ISO 8601 format
- `deviceName`: optional device name
- `operatingSystem`: optional OS display name
- `collector`: optional collector label
- `collectionWarnings`: optional list of short messages; absence is not proof
  that every source was accessible
- `processes`, `services`, `scheduledTasks`, `startupEntries`,
  `networkEndpoints`, `localAccounts`: arrays described below

## Records

- Process: `pid`, `parentPid`, `name`, `executablePath`, `user`, `privilege`,
  `signerStatus`
- Service: `name`, `displayName`, `state`, `startType`, `account`,
  `executablePath`, `signerStatus`
- Scheduled task: `name`, `taskPath`, `state`, `principal`, `executablePath`
- Startup entry: `name`, `source`, `executablePath`
- Network endpoint: `protocol`, `localAddress`, `localPort`, `remoteAddress`,
  `remotePort`, `state`, `pid`, `processName`
- Local account: `name`, `enabled`, `groups`

The exporter intentionally omits process command lines, task arguments,
startup command arguments, document contents, browser data, credential values,
and cloud-account tokens. `privilege` is reported as `Unknown` because this
collector does not inspect each process token. Missing fields or inaccessible
sources must remain unknown rather than being interpreted as safe.

The app accepts only schema version `1`, caps imports at 10 MB and each
metadata group at 10,000 records, and retains only fields named in its
inventory tables. Unknown fields are discarded during import.

## Limits

The hosted web app cannot read the computer that opened it. The user must
explicitly choose a JSON file to import. Imported system metadata can still be
sensitive: review it before sharing, and do not upload the export to another
service. Local browser storage is not encrypted or protected against other
software running as the same browser profile.
