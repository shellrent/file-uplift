# Changelog

All notable changes to `@shellrent/file-uplift`. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[semantic versioning](https://semver.org/). `GH-n` refers to the
[GitHub issues](https://github.com/shellrent/file-uplift/issues).

## [Unreleased]

### Added

- Project setup: build, base theme, development page with simulated upload routes, tests and CI.
- `FileUplift` class for `<input type="file">`, without interface yet: configuration from
  JavaScript, `data-file-uplift-*` attributes and `data-file-uplift-config` with the option
  names of bootstrap-fileinput, English and Italian texts replaceable with `labels`, events
  named `<name>.file-uplift`, `init(root)` and automatic initialization (GH-1).
