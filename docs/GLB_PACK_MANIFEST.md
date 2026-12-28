# AJIT v3.2 — Core 6 GLB Pack (Tripo Pro, 2026-12-28)

Tripo Studio (Tripo Pro 월간).
All exports: **GLB (glTF 2.0, PBR metallic-roughness, embedded 2K textures)**.

## Deliverables (`web/public/assets/`)

| File | Size | Tris | Verts | Skin | H (m) |
|---|---:|---:|---:|---|---:|
| `char_male.glb` | 4.22 MB | 22,140 | 13,533 | no | 1.000 |
| `char_female.glb` | 4.40 MB | 23,594 | 14,112 | no | 1.000 |
| `char_female_rigged.glb` | 4.69 MB | 23,594 | 14,112 | yes (65 bones) | 0.978 |
| `char_male_clean_rigged.glb` | 4.61 MB | 22,951 | 13,721 | yes (65 bones) | 0.980 |
| `shop_tools.glb` | 3.56 MB | 19,710 | 15,652 | no | 0.489 (W 0.94 × D 1.00 m) |
| `bank_plaza.glb` | 2.87 MB | 22,567 | 15,698 | no | 0.426 (W 0.94 × D 1.00 m) |
| `tree_pine.glb` | 1.63 MB | 9,880 | 6,449 | no | 1.000 |
| `tree_broadleaf.glb` | 2.40 MB | 13,837 | 10,411 | no | 1.000 |

Every GLB: 1 mesh primitive, attributes POSITION/NORMAL/TEXCOORD_0, material doubleSided PBR with
`baseColorTexture` + `normalTexture` + `metallicRoughnessTexture` (2048² JPEG/PNG; tree MR map 1024²).
The rigged file adds JOINTS_0 / WEIGHTS_0 (+ `neutral_bone`).

Checksums (md5, first 10 chars): char_male `1205f80007`, char_female `25d4457756`,
char_female_rigged `af9126d3cf`, char_male_clean_rigged `ffd4d17840`, shop_tools `535c441b92`, bank_plaza `8714af38c5`,
tree_pine `b780e635a7`, tree_broadleaf `523392906a`.

Note: the export scale is ~1.0 m tall for characters and ~0.94 × 1.00 m footprint for shop/bank.
Scale to the sizes in `docs/ASSETS_LICENSE.md` (characters ~2.1 m, shop/bank 15 × 12 m,
trees 5–7 m) on load.

## Pipeline per asset

Characters (H3.5 HD source models, retopologized and rigged):
1. 리토폴로지: Smart Mesh **P2.0**, **쿼드**, Smart UV ON, 목표 12,000 → 60 cr each.
2. 리깅: 자동 리깅 (인간형, Mixamo 스켈레톤 프리셋) → 20 cr each.
3. 내보내기 GLB, texture 2K, skeleton export ON (rigged file only).

World assets:
1. HD 모델(H3.5 New) 생성 from image → 70 cr each.
2. 리토폴로지: Smart Mesh **P2.0**, **삼각형** + Smart UV ON → 55 cr each (targets: shop 24,000, bank 20,000, pine 8,000, broadleaf 10,000).
3. 내보내기 GLB, texture 2K.

**Retopo with Smart UV ON auto-remaps/bakes the original texture onto the new UV layout** — no separate Texture pass was needed (verified: exported baseColor/normal/MR maps present and correct).

## Credit ledger (3,020 → 2,360; total spent 660)

| # | Operation | Credits | Balance |
|---|---|---:|---:|
| 0 | Starting balance (Pro, 3,000 + 20 leftover) | – | 3,020 |
| 1 | Male retopology (P2.0 quad 12,000 + Smart UV) | 60 | 2,960 |
| 2 | Male auto-rig (humanoid, Mixamo) | 20 | 2,940 |
| 3 | Female retopology (P2.0 quad 12,000 + Smart UV) | 60 | 2,880 |
| 4 | Female auto-rig (humanoid, Mixamo) | 20 | 2,860 |
| 5 | Toolshop H3.5 HD generation | 70 | 2,790 |
| 6 | Toolshop retopology (P2.0 triangle 24,000 + Smart UV) | 55 | 2,735 |
| 7 | Bank H3.5 HD generation | 70 | 2,665 |
| 8 | Bank retopology (P2.0 triangle 20,000 + Smart UV) | 55 | 2,610 |
| 9 | Pine H3.5 HD generation | 70 | 2,540 |
| 10 | Pine retopology (P2.0 triangle 8,000 + Smart UV) | 55 | 2,485 |
| 11 | Broadleaf H3.5 HD generation | 70 | 2,415 |
| 12 | Broadleaf retopology (P2.0 triangle 10,000 + Smart UV) | 55 | **2,360** |

## Known issues / notes

- **Male auto-rig**: 66-joint Mixamo skeleton spans the body correctly, BUT the axe/hand cluster's dominant
  weight is `RightHandThumb3` (983 verts, bbox x −0.29..−0.12, y 0.12..0.31 — the axe blade + handle end).
  Animating the thumb will swing the axe oddly → use `char_male.glb` (clean unrigged) as the default.
  The axe-carrying male rigged export is not included in this pack.
- **Male clean re-rig (`char_male_clean_rigged.glb`)**: the clean empty-hands male was retopologized and
  auto-rigged (humanoid, Mixamo, 65-joint skeleton + `neutral_bone`), 0.98 m tall, no animation tracks.
  Added as a drop-in alternative to `char_male.glb` for animation; existing `char_male.glb` is kept.
- **Female auto-rig**: weights look sane (Head 6,307, arms/legs/spine/shoulders/feet clusters).
- **Shop/bank**: minor texture smears on thin wall edges / window frames after retopo (visible mostly on the
  rear walls); front/storefront reads clean. Buildings are open-roof shells (no ceiling) as designed.
- **tree_broadleaf**: 13,837 tris (requested 10,000; slightly over the 12k guideline).
- Preview renders were produced offline from the exported GLBs; no preview images are included in the repository.
