#!/bin/sh
# Versionsnummer erhöhen: ändert js/config.js und alle ?v=… in index.html,
# damit der TV-Browser keine alten Dateien aus dem Cache nimmt.
# Aufruf: ./bump-version.sh 1.0.1
set -e
if [ -z "$1" ]; then
  echo "Aufruf: $0 <neue-version>   (aktuell: $(sed -n 's/.*VERSION: "\(.*\)".*/\1/p' js/config.js))"
  exit 1
fi
cd "$(dirname "$0")"
sed -i "s/VERSION: \"[^\"]*\"/VERSION: \"$1\"/" js/config.js
sed -i "s/?v=[0-9A-Za-z._-]*\"/?v=$1\"/g" index.html
echo "Version $1 gesetzt."
grep -c "?v=$1" index.html | xargs echo "Einträge in index.html:"
