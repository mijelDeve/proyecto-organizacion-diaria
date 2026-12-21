#!/bin/sh
set -e
# Migraciones pendientes (y categorías iniciales en la primera instalación); después, el servidor.
node /app/setup.cjs
exec node /app/server.js
