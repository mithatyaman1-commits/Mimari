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
  "ThatOpen/engine_web-ifc 5972c46581c850803653165ef485881df21e4e99"
  "ThatOpen/engine_components 7888ed9a9f260a6a9c6f6417e00368672cfa140d"
  "specklesystems/speckle-server 51d43b91c4681a75bff8b285da7f443a4599da67"
  "elalish/manifold 7bcb966b82a0e59a997f047a34cfc05a061532b5"
  "donalffons/opencascade.js 5ff2b750ba4b9a9fdfbff8842712cbb562e78ce7"
  "sgenoud/replicad 7904f46d3f08f16198c8a218ae5df37cbb23d20d"
  "mapbox/earcut 5fe0c616e296afd6bf31709fef5ecaf02328a701"
  "gkjohnson/three-mesh-bvh 5f0cba5a1145122961cbeb37b6ce1f504eaab09a"
  "mourner/suncalc e74c269603dc232d0b3c9d0b4cabe9d75be35c25"
  "pvlib/pvlib-python ee9c0e7092092a9f3fc0ddcdee5760b42dfd6c8d"
  "NREL/OpenStudio 35da8c3349beb3120efcf6820212ea9883176dea"
  "AcademySoftwareFoundation/MaterialX 0cea7c652bf29b85401724e179c798a15dfa7389"
  "RenderKit/oidn 6602ee2ca38a1a2a02135beed8f6e68eed630180"
  "pmndrs/postprocessing a1f103559d15cf56cbcbb15d4373711b09418f3f"
  "N8python/n8ao d86b3e5c3ebc9f00a6b6613f22b391bb0915c579"
  "erichlof/THREE.js-PathTracing-Renderer 696eeb5bc0d3411225836c653df05e0abd0a2f4f"
  "mitsuba-renderer/mitsuba3 c174d23dd15e6761da0c4575788c1b90041301d0"
  "LuxCoreRender/LuxCore 283cdffd2c21defde3d4d9e61e5d474fbad88d73"
  "google/filament 470a58acdf9a93f097221a52161245ad2e239593"
  "donmccurdy/glTF-Transform c5cfdeb0d57162b4d920104d2e8c203331f2810b"
  "assimp/assimp 5e6a4114ef811f0a0fe5e7e7fb5c279655e78934"
  "mozman/ezdxf aa64a27b38efce32af0a696d817efce61eb3e516"
  "gdsestimating/dxf-parser 0df7a37a4207a1f925b8d0bfffc270ff121446b4"
  "dgreenheck/ez-tree dcf309bd86bd521083d9c70f01f2de45fdc7c457"
  "xeokit/xeokit-sdk 677a5112f15195dec2b0c40c7d31be0cee0aedad"
  "ladybug-tools/ladybug c33e99738528aeff11b38f5585383940007be09b"
  "wassimj/Topologic 0f2397593cd19898ae4113ec828f6c6d62387dd6"
  "LibreDWG/libredwg 86e0f0b5bb24c3ee41696a4cf01ef1e036691161"
  "LibreCAD/LibreCAD 6e53a747686fab30c4157a421be62239961f6862"
  "CubiCasa/CubiCasa5k c34440266665a11f4484eb06cd2e4b7d72ad76c1"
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
