## 0. npm test did not run
- Found: ran the README's test command on the untouched clone; got MODULE_NOT_FOUND.
- Cause: on Node 22, `node --test test/` treats test/ as a file, not a folder.
- Fix: changed the script to `node --test test/*.test.js`.