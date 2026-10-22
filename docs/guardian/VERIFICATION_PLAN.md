# Verification plan — inventory MVP

## Web app checks

- Import a valid version-1 JSON snapshot and confirm its device name,
  collection time, record counts, and rows are visible.
- Reload the page and confirm the imported snapshot and protected-location
  labels remain in the same browser.
- Search and filter each inventory group and confirm the displayed data stays
  tied to the imported snapshot.
- Import malformed JSON, an unsupported schema version, and a file above the
  documented size limit; each must be rejected with a clear message and must
  not replace existing data.
- Import a group with an invalid record or more than 10,000 records and confirm
  the whole import is rejected rather than silently dropping data.
- Include undocumented fields such as command-line arguments in a test record
  and confirm they are discarded by the browser importer and absent from an
  exported snapshot.
- Import a valid snapshot with missing optional sections and confirm the UI
  marks those areas as not provided rather than treating them as empty or safe.
- Export the snapshot and compare its data with the imported file.
- Confirm clearing requires an explicit confirmation and removes the app's
  saved local data.
- Add and remove protected-location labels and access-tool notes; verify the
  UI identifies them as owner-entered local reminders, not detected or
  enforced policy.
- Inspect browser network activity during import and confirm the inventory
  content is not sent to a server.
- Confirm the authority status shows inventory availability separately from
  policy configuration and enforcement verification, and never labels this
  inventory-only MVP as protected.
- Verify that no model or local agent is connected and that no operation
  broker accepts endpoint actions in this release.

## Windows exporter checks

Run only on an authorized disposable Windows test machine after reviewing the
script. Confirm that declining the prompt exits without collecting, accepting
it emits valid JSON, no service/startup/policy settings change, and no output
contains file contents, command-line arguments, or credential values. Test
under a standard user first; record inaccessible sources as warnings. Do not
test by attempting to evade monitoring or by interacting with another
person's device.

## Future broker checks — not implemented

Before any local agent or enforcement release, test that unapproved file,
network, command, and connector operations are denied at the resource or broker
boundary. Also test unknown identity, unavailable enforcement, revoked or
replayed permits, alternate connectors, and model fallback. Until those tests
run against real enforcement controls, the status must remain **NOT VERIFIED**.

## Acceptance language

Report outcomes as observed, failed, unknown, or not tested. A successful
inventory export does not prove the endpoint is protected.
