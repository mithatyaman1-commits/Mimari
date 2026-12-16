#!/usr/bin/env bash
# REPOLAR.md'deki referans repoları sabit commit'lerinde, geçmişsiz indirir.
# Kullanım: scripts/repolar-indir.sh [hedef-klasör]   (varsayılan: ../referans)
set -euo pipefail

hedef="${1:-$(cd "$(dirname "$0")/../.." && pwd)/referans}"

repolar=(
  "pascalorg/editor d1b6ab781218f73050a9439492c125f069ca9118"
  "TangSY/aedifex 8cb1164ac017089879d9da36815e4d9259ce693b"
  "laanlabs/openplan3d 791cd8d9f3fd27c1b7ad2d3561efb947206ba3ca"
  "laurent512/opencalque dd839ba10f5a7a5be14417a3da1add432a78cf79"
  "mrdoob/three.js 9094bfa1797c0f5cdf5f692f79a3ce7cd4b288b6"
  "pmndrs/react-three-fiber d23a8b4b6415ba8df3516a37d379c076c5343e28"
  "pmndrs/drei cde4f6aedb2a8a2cc22ea6b6b5209ce4dca3d823"
  "gkjohnson/three-gpu-pathtracer 398074a75a0c3ea91d87579c518eb99082c49d4b"
  "blender/blender 2324bb294521b9812968010c15a2dce651d40876"
  "IfcOpenShell/IfcOpenShell 3fd10f5cc91bee4a6c771361dbabf7243b70462e"
  "FreeCAD/FreeCAD 47c851a2f753978dbb9c66560e531361787bba00"
  "Open-Cascade-SAS/OCCT e9852726ce12451b667fa3f35cd72380b108970e"
)

for satir in "${repolar[@]}"; do
  read -r repo commit <<<"$satir"
  klasor="$hedef/$repo"
  if [ -d "$klasor/.git" ]; then
    echo "var: $repo"
    continue
  fi
  echo "indiriliyor: $repo @ $commit"
  mkdir -p "$klasor"
  git -C "$klasor" init -q
  git -C "$klasor" remote add origin "https://github.com/$repo.git"
  git -C "$klasor" fetch -q --depth 1 origin "$commit"
  git -C "$klasor" checkout -q FETCH_HEAD
done
