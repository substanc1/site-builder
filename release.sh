#!/bin/bash
# Выпуск новой версии: ./release.sh 1.2.0 "Что изменилось". Программа на других компьютерах обновится сама.
set -euo pipefail
cd "$(dirname "$0")"
[[ "${1:-}" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && -n "${2:-}" ]] || { echo 'Нужно так: ./release.sh 1.2.0 "Что изменилось"'; exit 1; }
[[ "$(git config user.email)" == *@users.noreply.github.com ]] || { echo "В подписи коммитов личная почта, выпуск остановлен"; exit 1; }
./test.sh
echo "$1" > VERSION; echo "$2" > NOTES.txt
git add -A
git diff --cached --name-only
git commit -m "Версия $1: $2"
git tag "v$1"
git push --atomic origin HEAD:main "v$1"
echo "Сборка идёт на GitHub, обычно это несколько минут."
