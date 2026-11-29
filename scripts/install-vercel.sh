#!/bin/sh
set -eu

if [ ! -f config.json ]; then
  cp config.json.example config.json
fi

# The dependency locks reference public GitHub repositories using Git and SSH URLs.
export GIT_CONFIG_COUNT=3
export GIT_CONFIG_KEY_0=url.https://github.com/.insteadOf
export GIT_CONFIG_VALUE_0=ssh://git@github.com/
export GIT_CONFIG_KEY_1=url.https://github.com/.insteadOf
export GIT_CONFIG_VALUE_1=git@github.com:
export GIT_CONFIG_KEY_2=url.https://github.com/.insteadOf
export GIT_CONFIG_VALUE_2=git://github.com/

# The frontend uses the shared code, but it does not need server native addons.
npm ci --include=dev --ignore-scripts
NODE_ENV=development npm ci --prefix website/client --include=dev
