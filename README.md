# CRIMSON TAB SAVER

A URL saving and collection manager for Opera GX.

## About

CRIMSON TAB SAVER is a custom browser extension designed for users who frequently save URLs for later reading, reference, research, shopping, guides, tutorials, and other online content.

It focuses on:

* Saving URLs from open browser tabs
* Organizing saved URLs into domain-based collections
* Creating custom collections
* Searching saved URLs
* Detecting and highlighting duplicate URLs
* Cleaning and normalizing URLs
* An Opera GX-inspired interface

The goal is to provide a simple local alternative to browser bookmarks for users who frequently accumulate large numbers of URLs and want a more flexible way to organize them.

## Project Philosophy

CRIMSON TAB SAVER is intended to remain free and open source.

The project is released under the GNU General Public License v3.0 (GPLv3) because improvements, extensions, and derivative works should remain available to the community that helped create and improve the project.

Any distributed modifications must also remain open source under the terms of the GPLv3 license.

## Features

### Tab Saving

Includes:

* Save URLs from all currently open browser tabs
* Automatically group saved URLs by domain
* Preserve page titles
* Record when URLs were saved
* Clean and normalize URLs when saving
* Avoid saving duplicate URLs

URL normalization removes common tracking parameters and other URL variations that would otherwise cause the same page to appear as multiple different URLs.

### URL Organization

Saved URLs are organized into:

* Domain collections for domains containing multiple saved URLs
* Custom user-created collections

### Search and Sorting

Includes:

* Search by domain, page title, URL
* Alphabetical sorting
* Newest-first sorting

### Backup and Import

Saved data can be exported as:

* JSON
* XML
* TXT

Backups can be imported using either:

* Replace — replace the existing saved URLs
* Merge — add URLs from the backup without creating duplicates

A backup can also be created automatically before replacing the current saved data.

## Installation (Developer Mode)

CRIMSON TAB SAVER is currently distributed as an unpacked extension.

1. Download or clone this repository:

```bash
git clone https://github.com/czprod/crimson-tab-saver.git
```

2. Open:

```text
opera://extensions
```

3. Enable:

```text
Developer mode
```

4. Select:

```text
Load unpacked
```

5. Choose the CRIMSON TAB SAVER folder.

## Supported Browsers

Currently supported:

* Opera GX

The extension is designed primarily around Chromium and Opera GX extension APIs.

Compatibility with other Chromium-based browsers may vary depending on browser-specific APIs and behaviour.

## Data and Privacy

CRIMSON TAB SAVER stores its saved URLs, collections, settings, and related data locally using the browser's extension storage.

The extension does not require a cloud account or external synchronization service.

Backup files are created locally by the user when using the export functionality.

## AI Assistance Disclosure

CRIMSON TAB SAVER was developed with assistance from artificial intelligence tools.

AI assistance was used for:

* Code suggestions
* Debugging assistance
* Refactoring
* Documentation

The project direction, architecture decisions, testing, validation, and final integration remain the responsibility of the maintainer.

AI-generated suggestions may contain errors and are reviewed and tested before being included in the project.

## Disclaimer

CRIMSON TAB SAVER is an independent hobby project.

It is not affiliated with, endorsed by, or sponsored by Opera Software or Opera GX.

## License

Released under the GNU General Public License v3.0.

See `LICENSE`.
