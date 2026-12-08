git config --global user.name "Joan Puigcerver"
git config --global user.email joan@example.com
git config --global alias.lg "log --graph --abbrev-commit --decorate --format=format:'%h - %s - %an%d'"
git config --global alias.lga '!git lg --all'
## Autenticació
gh auth login
## Creació del repositori remot
gh repo create bloc3_exercici --public
gh repo view bloc3_exercici
## Creació del repositori local
mkdir bloc3_exercici
cd bloc3_exercici
git init -q
echo -e "El Hobbit\nDune\n1984" > llibres.txt
git add llibres.txt
git commit -m "Afegits llibres"
git branch -m main
## Enllaç amb el remot
git push
git remote add origin https://github.com/alumne/bloc3_exercici.git
git remote -v
git push
git push -u origin main
git status
git lga
gh repo view bloc3_exercici
## Clonació
cd ..
git clone https://github.com/alumne/bloc3_exercici.git bloc3_exercici_clone
cd bloc3_exercici_clone
ls
git config user.name "Brian"
git config user.email "brian.cohen@example.com"
git branch -vv
git lga
## Publicació de canvis (clone)
echo "La vida de Brian" > pelicules.txt
git add . && git commit -m "Pel·lícula: La vida de Brian"
git status
git push
## Fusió directa (original)
cd ../bloc3_exercici
git status
git fetch
git status
git lga
git merge origin/main
git status
## Branques divergents
echo "Interstellar" >> pelicules.txt
git commit -am "Afegida pel·lícula"
git push
cd ../bloc3_exercici_clone
echo "Monty Python and the Holy Grail" >> pelicules.txt
git commit -am "Pel·lícula: Holy Grail"
git push
git pull
git status
git pull --no-rebase
git status
cat pelicules.txt
echo -e "La vida de Brian\nInterstellar\nMonty Python and the Holy Grail" > pelicules.txt
git add pelicules.txt
git commit
git push
git lga
## Canvi de base
cd ../bloc3_exercici
git pull
echo "Matrix" >> pelicules.txt
git commit -am "Afegida altra pel·lícula"
git push
cd ../bloc3_exercici_clone
git fetch
echo "El sentit de la vida" >> pelicules.txt
git commit -am "Pel·lícula: El sentit de la vida"
git status
git rebase origin/main
echo -e "La vida de Brian\nInterstellar\nMonty Python and the Holy Grail\nMatrix\nEl sentit de la vida" > pelicules.txt
git add pelicules.txt
@editor Pel·lícula: El sentit de la vida
git rebase --continue
git push
git lga
## Branques i remots
cd ../bloc3_exercici
git pull
git switch -c musica
echo "Bohemian Rhapsody" > musica.txt
git add . && git commit -m "Afegida música"
git push -u origin musica
git branch -a
git branch -vv
git ls-remote origin
git switch main
git merge musica
git push
git branch -d musica
git push origin --delete musica
git branch -a
git lga
cd ../bloc3_exercici_clone
git fetch --prune
git branch -a
git pull
git lga
git remote show origin
## Errors
git push origin nope
git clone https://github.com/alumne/no-existeix.git
git clone git@github.com:alumne/no-existeix.git
git remote add origin https://github.com/alumne/x.git
git pull origin
