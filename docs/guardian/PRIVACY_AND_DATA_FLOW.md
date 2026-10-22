# Privacy and data flow — inventory MVP

## Data flow

1. The user reviews and runs the optional PowerShell exporter on their own
   Windows device, subject to their existing execution policy.
2. The exporter reads system metadata and writes a JSON snapshot to standard
   output. It does not install, persist, connect to a remote host, or change
   operating-system settings.
3. The user explicitly selects a JSON file in the web app.
4. The browser parses the file and stores the validated snapshot and protected
   location labels in that browser's local storage.
5. The user can export or clear the stored snapshot from the app.

The app has no endpoint for inventory uploads and does not send imported
records to the API server. Loading the app itself still requests its static
application files from the hosting platform.

## Data minimization

The exporter collects metadata needed for the first inventory view: process
and service identities, scheduled-task and startup executable paths, network
endpoint addresses and ports, and local account names and group membership.
It does not collect file contents, command-line arguments, browser history,
screen/audio data, credential-store contents, or cloud-account secrets.

Network addresses, usernames, machine names, and executable paths can identify
people, devices, or private infrastructure. Treat an export as sensitive.

## Storage and deletion

Browser local storage survives reloads but is not encrypted, is not an OS
security boundary, and may be readable by other code running in that browser
profile. Do not use the hosted prototype as a vault for confidential inventory.
The clear action removes the app's stored snapshot and protected-location
labels from that browser profile. It cannot delete copies exported elsewhere.
