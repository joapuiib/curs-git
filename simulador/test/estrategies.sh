## Exercici 05 Estratègies de ramificació
git config --global user.name "Alumne"
git config --global user.email "alumne@example.com"
git config --global init.defaultBranch main
mkdir bloc5_exercici
cd bloc5_exercici
git init -q
echo "# Pel·lícules i sèries" > README.md
git add README.md
git commit -m "Commit inicial"
git branch develop
git branch feature/pelicules-terror develop
git branch feature/pelicules-comedia develop
git branch feature/series-drama develop
git branch feature/series-animacio develop
git switch -q feature/pelicules-terror
echo "Alien" >> pelicules.txt
git add . && git commit -qm "Alien"
echo "The Thing" >> pelicules.txt
git commit -qam "The Thing"
git switch -q feature/pelicules-comedia
echo "Airplane" >> pelicules.txt
git add . && git commit -qm "Airplane"
echo "Life of Brian" >> pelicules.txt
git commit -qam "Life of Brian"
git switch -q feature/series-drama
echo "The Wire" >> series.txt
git add . && git commit -qm "The Wire"
echo "Mad Men" >> series.txt
git commit -qam "Mad Men"
git switch -q feature/series-animacio
echo "Arcane" >> series.txt
git add . && git commit -qm "Arcane"
echo "Bluey" >> series.txt
git commit -qam "Bluey"
git lga
## Integració
git switch develop
git merge --squash --ff-only feature/pelicules-terror
git commit -m "Pel·lícules de terror"
git branch -D feature/pelicules-terror
git switch feature/pelicules-comedia
git merge --no-ff --no-edit develop
cat pelicules.txt
echo -e "Alien\nThe Thing\nAirplane\nLife of Brian" > pelicules.txt
git commit -am "Merge develop"
git switch develop
git merge --squash --ff-only feature/pelicules-comedia
git commit -m "Pel·lícules de comèdia"
git branch -D feature/pelicules-comedia
git switch feature/series-drama
git merge --no-ff --no-edit develop
git switch develop
git merge --squash --ff-only feature/series-drama
git commit -m "Sèries de drama"
git branch -D feature/series-drama
git switch feature/series-animacio
git merge --no-ff --no-edit develop
echo -e "The Wire\nMad Men\nArcane\nBluey" > series.txt
git commit -am "Merge develop"
git switch develop
git merge --squash --ff-only feature/series-animacio
git commit -m "Sèries d'animació"
git branch -D feature/series-animacio
## Publicació
git switch main
git merge --ff-only develop
git lga
