git config --global user.name "Alumne Prova"
git config --global user.email alumne@example.com
git config --global alias.lg "log --graph --abbrev-commit --decorate --format=format:'%C(bold blue)%h%C(reset) - %C(bold green)(%ar)%C(reset) %C(white)%s%C(reset) %C(dim white)- %an%C(reset)%C(bold yellow)%d%C(reset)'"
git config --global alias.lga '!git lg --all'
mkdir bloc2_exercici
cd bloc2_exercici
git init
echo -e "El Hobbit\nDune\n1984" > llibres.txt
git status
git add llibres.txt
git commit -m "Llibres"
git branch -m main
git switch -c musica
echo -e "Bohemian Rhapsody\nImagine\nHey Jude" > musica.txt
git add . && git commit -m "Música"
git switch main
git merge musica
## divergents
git branch mes-llibres
git branch mes-musica
git switch mes-llibres
echo "Fundació" >> llibres.txt
git commit -am "Més llibres"
git switch mes-musica
echo "Yesterday" >> musica.txt
git commit -am "Més música"
git switch main
git merge mes-llibres
git merge mes-musica -m "Fusió de branques divergents"
## conflictes merge
git branch llibres-ciencia-ficcio
git branch llibres-fantasia
git switch llibres-ciencia-ficcio
echo "Neuromante" >> llibres.txt
git commit -am "Llibres ciència ficció"
git switch llibres-fantasia
echo "El nom del vent" >> llibres.txt
git commit -am "Llibres fantasia"
git switch main
git merge llibres-ciencia-ficcio
git merge llibres-fantasia
git status
cat llibres.txt
git diff
echo -e "El Hobbit\nDune\n1984\nFundació\nNeuromante\nEl nom del vent" > llibres.txt
git add llibres.txt
git status
git commit -m "Fusió de branques divergents amb conflictes"
## eliminació
git branch series
git branch pelicules
git switch series
echo "Breaking Bad" > series.txt
git add series.txt
git commit -m "Sèries"
git switch main
git branch -d pelicules
git branch -d series
git branch -D series
## rebase
git branch series
git branch pelicules
git switch series
echo "Breaking Bad" > series.txt
git add series.txt
git commit -m "Sèries"
git switch pelicules
echo "Interstellar" > pelicules.txt
git add pelicules.txt
git commit -m "Pel·lícules"
git switch main
git merge pelicules
git switch series
git rebase main
git switch main
git merge series
## rebase conflictes
git branch series-accio
git branch series-drama
git switch series-accio
echo "24" >> series.txt
git commit -am "Sèries acció"
git switch series-drama
echo "The Wire" >> series.txt
git commit -am "Sèries drama"
git switch main
git merge series-accio
git switch series-drama
git rebase main
git status
cat series.txt
echo -e "Breaking Bad\n24\nThe Wire" > series.txt
git add series.txt
@editor Sèries drama
git rebase --continue
git switch main
git merge series-drama
git lga
git log -1
git branch -v
