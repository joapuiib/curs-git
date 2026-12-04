## Exercici 04 Git avançat
@file ~/setup_exercici_avancat.sh ../docs/files/avancat/stdout/exercici/setup_exercici_avancat.sh
git config --global user.name "Alumne"
git config --global alias.lg "log --graph --abbrev-commit --decorate --format=format:'%C(bold blue)%h%C(reset) - %C(bold green)(%ar)%C(reset) %C(white)%s%C(reset) %C(dim white)- %an%C(reset)%C(bold yellow)%d%C(reset)'"
git config --global alias.lga '!git lg --all'
git config --global user.email "alumne@example.com"
bash setup_exercici_avancat.sh
pwd
cd git_avancat_exercici
## Tasca 1
git switch canvi/B
git reset --hard HEAD~1
git switch canvi/C
git reset --hard HEAD~1
git switch canvis
git reset --hard HEAD~1
git switch main
git lga
## Tasca 2
git switch canvi/A
git commit --amend -m "Canvi A"
git switch main
git lga
## Tasca 3
git switch canvis
git cherry-pick canvi/A canvi/B canvi/C
git status
sed -i '/^<<<<<<<.*$/d; /^=======/d; /^>>>>>>>.*$/d' README.md
cat README.md
git add README.md
git cherry-pick --continue
sed -i '/^<<<<<<<.*$/d; /^=======/d; /^>>>>>>>.*$/d' README.md
git add README.md
git cherry-pick --continue
sed -i '/^<<<<<<<.*$/d; /^=======/d; /^>>>>>>>.*$/d' README.md
git add README.md
git cherry-pick --continue
cat README.md
git lga
git branch -D canvi/A canvi/B canvi/C
## Integrar els canvis
git switch main
git merge --squash canvis
git commit -m "Canvis A, B i C"
git branch -D canvis
## Desfer un canvi publicat
echo "- Canvi D" >> README.md
git commit -a -m "Canvi D"
git revert --no-edit HEAD
## Estat final
git tag -a GitAvançat -m "Estat final després de l'exercici de Git avançat"
git show GitAvançat
git lga
