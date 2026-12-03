## Opcions d'avanç ràpid de git merge
git config --global user.name A
git config --global user.email a@a
git config --global init.defaultBranch main
mkdir r && cd r && git init -q
echo a > a.txt && git add . && git commit -qm "A"
git switch -qc tema
echo b > b.txt && git add . && git commit -qm "B"
git switch -q main
## --ff-only amb avanç ràpid possible
git merge --ff-only tema
git reset -q --hard HEAD~1
## --no-ff amb avanç ràpid possible
git merge --no-ff --no-edit tema
git log --oneline --graph
git reset -q --hard HEAD~1
## --ff-only amb branques divergents
echo c > c.txt && git add . && git commit -qm "C"
git merge --ff-only tema
## config merge.ff
git config merge.ff only
git merge tema
git config merge.ff false
git reset -q --hard HEAD~1
git merge --no-edit tema
git log --oneline --graph
## -ff-only (un sol guió)
git merge -ff-only tema
