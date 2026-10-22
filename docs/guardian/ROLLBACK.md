# Rollback and data cleanup

The MVP makes no Windows configuration changes, so it has no host policy or
service to roll back.

To remove local data, use **Clear local snapshot** in the app; this leaves
protected-location labels and access notes intact. Remove those entries
individually in their sections. Browser-local data can also be cleared by
removing this site's storage in the browser, but doing so removes all of this
app's saved local data.

The optional exporter creates no output file unless the user redirects its
standard output. Delete any redirected JSON export separately and review the
recycle bin or backup locations if a complete removal is required.

Stopping use of the web app does not uninstall or alter the exporter; the
exporter is a standalone script and is not installed.
