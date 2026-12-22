#!/bin/sh
# Ставит хуки в общую папку .git/hooks: они действуют во всех worktree, в том числе на старых ветках.
# Чужой хук (не совпадающий ни с одной версией из истории scripts/) не затирает; --force затирает.
set -eu

force=${1:-}
src=$(cd "$(dirname "$0")" && pwd -P)
cd "$src/.."
dir=$(cd "$(git rev-parse --git-common-dir)" && pwd -P)/hooks
hooks='pre-commit:pre-commit pre-merge-commit:pre-commit pre-push:pre-push'

if path=$(git config --get core.hooksPath); then
  echo "install-hooks: задан core.hooksPath=$path, хуки из $dir git не запустит. Уберите настройку." >&2
  exit 1
fi

# наш ли это файл: такая же версия сейчас или когда-то в истории scripts/
ours() {
  blob=$(git hash-object --no-filters "$1")
  [ "$blob" = "$(git hash-object --no-filters "$src/$2")" ] ||
    git log --all --format= --raw --no-abbrev -- "scripts/$2" | awk '{print $4}' | grep -qx "$blob"
}

# сначала проверяем всё, потом ставим: половина хуков не установится
for h in $hooks; do
  dest=$dir/${h%:*}
  [ -e "$dest" ] || [ -L "$dest" ] || continue
  if [ "$force" != --force ] && ! { [ -f "$dest" ] && ours "$dest" "${h#*:}"; }; then
    echo "install-hooks: в $dest чужой хук. Ничего не изменено. Заменить: sh scripts/install-hooks.sh --force" >&2
    exit 1
  fi
done

mkdir -p "$dir"
for h in $hooks; do
  new=$(mktemp "$dir/.install.XXXXXX")
  cp "$src/${h#*:}" "$new"
  chmod 755 "$new"
  mv -f "$new" "$dir/${h%:*}"
  echo "${h%:*} -> $dir/${h%:*}"
done
