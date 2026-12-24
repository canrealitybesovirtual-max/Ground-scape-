# all rooms, train and platform into wt/L from the page without the train
set -e
cp game.pretrain.html ../wt/L/game.html
for q in "o24 cafe" "o27 izakaya" "o30 seven" "o36 market" "o50 pharmacy"; do python3 pack.py $q ../wt/L; done
cp ../wt/L/game.html game.pretrain.html
v/bin/python trainpatch.py ../wt/L; python3 platpatch.py ../wt/L/game.html
for n in 24 27 30 36 50; do python3 ppl.py $n p${n}ppl.json; done
bash ../t/syn.sh ../wt/L/game.html | tail -1
