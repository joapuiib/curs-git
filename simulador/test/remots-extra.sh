git config --global user.name "A"
git config --global user.email a@a
git config --global init.defaultBranch main
## Clon d'un repositori buit i primer push
gh repo create buit
git clone git@github.com:alumne/buit.git
cd buit
echo a > a.txt
git add . && git commit -qm "A"
git push
git status -sb
cd ..
## pull --rebase i configuració
gh repo create r
git clone -q https://github.com/alumne/r.git r1
git clone -q https://github.com/alumne/r.git r2
cd r1
echo 1 > f.txt
git add . && git commit -qm "u1"
git push -q
cd ../r2
echo 2 > g.txt
git add . && git commit -qm "u2"
git pull
git pull --ff-only
git pull --rebase
git status -sb
git push -q
git log --oneline
cd ../r1
git config pull.rebase true
echo 3 >> f.txt
git commit -qam "u3"
git pull
git log --oneline
git push --force
## Branques remotes
git switch -c feat
echo x > x.txt
git add . && git commit -qm "x"
git push -q origin feat
cd ../r2
git fetch -q
git branch -r
git switch feat
git branch -vv
git checkout -b feat2 origin/feat
git branch --unset-upstream
git branch -vv
git branch --set-upstream-to=origin/main
git branch -vv
git branch -dr origin/feat
git branch -r
## Non-fast-forward conegut
git switch main
git reset -q --hard HEAD~1
git push
git push -f
git status -sb
## remote rename / remove
git remote rename origin github
git remote -v
git branch -vv
git remote remove github
git remote
git branch -vv
## Remot local
cd ..
mkdir local && cd local
git init -q
echo l > l.txt
git add . && git commit -qm "local"
cd ..
git clone local local-clone
cd local-clone
echo m >> l.txt
git commit -qam "m"
git push
git push origin main:altra
git ls-remote
