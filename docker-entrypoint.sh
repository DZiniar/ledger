#!/bin/sh
set -eu

if [ ! -f "$DATABASE_PATH" ]; then
  echo "seeding workspace at $DATABASE_PATH"
  npm run seed
fi

exec npm start
