# Defensive coverage matrix — inventory MVP

| Area | Source in MVP | What is shown | What is not proven |
| --- | --- | --- | --- |
| Processes | Explicit JSON import from optional exporter | Name, PID/parent PID, path, owner when readable, signer status | Per-process privilege, complete process visibility, or safety |
| Services | Explicit JSON import | Service state, startup mode, account, parsed executable path, signer status | That a service is malicious or blocked |
| Scheduled tasks | Explicit JSON import | Name/path, state, principal, first action executable path | Arguments, all triggers, reliable run history, or tamper resistance |
| Startup entries | Explicit JSON import | Entry name, reported source, parsed executable path | Every persistence mechanism or hidden/alternate access path |
| Network | Explicit JSON import | Available TCP connections and UDP endpoints, ports, process attribution | All protocols, all traffic, destination safety, or blocked connections |
| Local accounts | Explicit JSON import | Local account name, enabled state, Administrators membership when readable | Complete identity/group graph or remote/cloud identities |
| Protected locations | Owner-entered label and path | Local reminder list | Filesystem permissions, access attempts, or protection status |
| Remote access / AI connectors | Owner-entered note | Name, category, owner-reported state, optional source label | Automatic discovery, configuration correctness, credential contents, or access control |
| Monitoring health | Not collected | Missing status is shown as not provided / not tested | Event delivery, dropped-event detection, alerting, or evidence integrity |

An absent item, empty list, or inaccessible source must not be interpreted as
safe. Named applications are inventory candidates only; the app makes no
malware attribution.
