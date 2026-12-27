#!/bin/bash
# Rebuilds every nature asset from scratch on the laptop (run inside ~/fly-work/nature/ after `npm install sharp`).
#   ./bake_all.sh            everything
#   ./bake_all.sh trees      only the tree impostors          ./bake_all.sh rocks      only the rocks
B=/Applications/Blender.app/Contents/MacOS/Blender
TREES="jacaranda_tree island_tree_01 island_tree_02 tree_small_02 fir_tree_01 searsia_lucida"
ROCKSRC="boulder_01 namaqualand_boulder_03 namaqualand_boulder_05 rock_moss_set_01 rock_face_02"
keep='^(TREE|HEIGHT|LEAF|MAT|RENDER|NORMAL|META|VERIFY|DIMS|LOW|BAKE|UNBAKED|GLB|PALM|Traceback|  File|[A-Za-z]*Error)'
what=${1:-all}
if [ "$what" != rocks ]; then
  for a in $TREES; do
    node fetch.mjs $a blend 1k
    $B -b src/$a/${a}_1k.blend -P bake_tree.py -- $a out 2>&1 | grep -E "$keep" | cut -c1-260
  done
  $B -b -P make_palm.py -P bake_tree.py -- palm out --object palm 2>&1 | grep -E "$keep" | cut -c1-260
  # Frame mapping check: independent renders from the contract's camera definition against atlas frames.
  $B -b src/island_tree_01/island_tree_01_1k.blend -P bake_tree.py -- island_tree_01 out --verify "7,7;5,2;4,4;0,3;2,6" 2>&1 | grep -E "$keep"
fi
if [ "$what" != trees ]; then
  for a in $ROCKSRC; do node fetch.mjs $a blend 1k; done
  run() { $B -b src/$1/$1_1k.blend -P bake_rock.py -- $2 out_rocks 2>&1 | grep -E "$keep" | cut -c1-240; }
  run boulder_01 rock_a; run namaqualand_boulder_03 rock_b; run namaqualand_boulder_05 rock_c
  run rock_moss_set_01 rock_cluster; run boulder_01 stack_a; run rock_face_02 stack_b
fi
node finish.mjs      # dist/: WebP atlases, GLBs, nature.json; nature.jpg: contact sheet
