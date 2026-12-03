## Casos addicionals: cherry-pick, squash, scripts i sed
git config --global user.name "Alumne"
git config --global user.email "alumne@example.com"
git config --global init.defaultBranch main
mkdir extra && cd extra && git init -q
echo "a" > f.txt && git add . && git commit -qm "Inicial"
git switch -qc tema
echo "b" >> f.txt && git commit -qam "B"
echo "c" > g.txt && git add . && git commit -qm "C"
echo "d" > h.txt && git add . && git commit -qm "D"
git switch -q main
echo "x" >> f.txt && git commit -qam "X"
## Rang sense conflicte
git cherry-pick tema~2..tema~1
## Conflicte, avortar
git cherry-pick tema~2
git cherry-pick main
git status
git cherry-pick --abort
git status -s
git log --oneline
## Conflicte, saltar
git cherry-pick tema~2 tema
git cherry-pick --skip
git log --oneline
cat h.txt
## Merge d'un commit de fusió
git cherry-pick nobranch
## --squash --ff-only sense avanç ràpid
git merge --squash --ff-only tema
git merge --squash --no-ff tema
## Scripts, test, sed i $(...)
echo 'if [ -d /no/existeix ]; then' > s.sh
echo '  echo "existeix"' >> s.sh
echo 'elif [ -f f.txt ]; then' >> s.sh
echo '  echo "fitxer f.txt"; cd /' >> s.sh
echo 'else' >> s.sh
echo '  echo "res"' >> s.sh
echo 'fi' >> s.sh
echo 'echo "arg: $1"' >> s.sh
bash s.sh hola
pwd
sed 's/a/A/g; /x/d' f.txt
sed -i 's/\(b\)/[\1]/' f.txt
cat f.txt
echo "data: $(date +%Y)" > /dev/null
test -f f.txt && echo "test ok"
[ "a" = "b" ] || echo "diferents"
rm s.sh
