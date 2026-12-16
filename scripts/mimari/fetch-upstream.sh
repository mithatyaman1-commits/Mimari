#!/usr/bin/env bash
# Mimari - dış kaynakları indirme betiği
#
# Mimari'nin kaynak kodu MIT lisanslıdır ve bu repoda bulunur. Aşağıdakiler ise
# bu repoda YENİDEN DAĞITILMAZ, çünkü lisansları buna izin vermez ya da kendi
# yukarı akış (upstream) projeleri vardır:
#
#   1. Pascal Editor'ün varlıkları (mobilya modelleri, malzeme dokuları, ikonlar,
#      sesler, demo sahnesi). Pascal'ın ASSETS.md dosyasına göre bunlar için
#      yeniden dağıtım izni yoktur. Bu betik onları doğrudan Pascal'ın herkese
#      açık reposundan, sizin makinenize, sizin kullanımınız için indirir.
#   2. Eklentiler (plugins/*): her biri kendi sahibinin reposundan, sabitlenmiş
#      commit ile indirilir.
#
# Kullanım:  ./scripts/mimari/fetch-upstream.sh
# Ardından:  bun install && bun dev
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
LOCK="$ROOT/scripts/mimari/upstream.lock"
ASSETS="$ROOT/scripts/mimari/restricted-assets.txt"
CACHE="$ROOT/.upstream-cache"

fetch_commit() { # <dizin> <sahip/repo> <commit>
  local dir="$1" repo="$2" sha="$3"
  if [ -d "$dir/.git" ] && [ "$(git -C "$dir" rev-parse HEAD 2>/dev/null)" = "$sha" ]; then
    return 0
  fi
  rm -rf "${dir:?}"
  mkdir -p "$dir"
  git -C "$dir" init -q
  git -C "$dir" fetch -q --depth 1 "https://github.com/$repo" "$sha"
  git -C "$dir" -c advice.detachedHead=false checkout -q FETCH_HEAD
}

mkdir -p "$CACHE"
while read -r target repo sha; do
  case "$target" in \#*|"") continue ;; esac
  if [ "$target" = "pascal-assets" ]; then
    echo "• Pascal varlıkları indiriliyor ($repo@${sha:0:7})"
    fetch_commit "$CACHE/pascal" "$repo" "$sha"
    while read -r path; do
      case "$path" in \#*|"") continue ;; esac
      src="$CACHE/pascal/$path"
      [ -e "$src" ] || { echo "  ! yukarı akışta yok: $path" >&2; continue; }
      mkdir -p "$ROOT/$(dirname "$path")"
      rm -rf "${ROOT:?}/${path:?}"
      cp -R "$src" "$ROOT/$path"
    done < "$ASSETS"
  else
    echo "• Eklenti: $target ($repo@${sha:0:7})"
    fetch_commit "$ROOT/$target" "$repo" "$sha"
    # Eklentiler monorepo'da workspace olarak çalışır: @pascal-app/* paketlerini
    # npm'den ayrı kopya olarak değil, bu repodaki çekirdek paketlerden alırlar.
    # Eklentinin kendi betikleri (test, build) Mimari'nin turbo işlerine katılmaz.
    node -e '
      const fs = require("fs"); const p = process.argv[1] + "/package.json";
      const pkg = JSON.parse(fs.readFileSync(p, "utf8"));
      const own = ["core", "editor", "viewer"].map((n) => "@pascal-app/" + n);
      // Geliştirme araçları (typescript, zod kopyası) ana çalışma alanından gelir.
      delete pkg.devDependencies;
      for (const name of own) if (pkg.peerDependencies) delete pkg.peerDependencies[name];
      pkg.dependencies = { ...(pkg.dependencies || {}) };
      for (const name of own) pkg.dependencies[name] = "workspace:*";
      delete pkg.scripts;
      fs.writeFileSync(p, JSON.stringify(pkg, null, 2) + "\n");
    ' "$ROOT/$target"
  fi
done < "$LOCK"

echo "Tamam. Şimdi: bun install && bun dev"
