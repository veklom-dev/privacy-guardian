# Repository reuse and license review

No Poltergeist or LockerPhycer checkout is present in this project. No remote
repository was changed, and no code from either project has been copied or
reviewed for this MVP.

Before integrating either repository, a maintainer should provide or create
local reference checkouts, record the exact source revision and license files,
inspect dependency manifests and lifecycle scripts, and review each candidate
module. Do not treat a repository name or README description as evidence that a
module provides a security boundary.

The MVP is currently independent of both repositories. Any later reuse
requires a written decision covering source reviewed, license compatibility,
tests performed, and remaining limitations.

For every module proposed for reuse, maintain a register of its purpose,
integration point, configuration, failure behavior, and test evidence. A
module's presence is not evidence that it is active or protective; unverified
modules must remain explicitly marked **NOT VERIFIED**.
