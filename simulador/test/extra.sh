git status
git config --global user.name "Alumne"
git config --global user.email a@example.com
git config --global init.defaultBranch main
mkdir bloc1 && cd bloc1 && git init
echo -e "A\nB\nC" > llibres.txt
git add llibres.txt
@editor __CANCEL__
git commit
@editor Primer commit\n# comentari
git commit
echo D >> llibres.txt
git diff
git add .
git diff --staged
git commit -m "Segon"
echo x > musica.txt
echo y > pelicules.txt
git add musica.txt
git status -s
git commit -m "Música"
echo P >> pelicules.txt
git restore pelicules.txt
echo log > 20261203.log
echo "*.log" > .gitignore
git status
mkdir tmp && cp *.txt tmp
git status
echo "tmp/" >> .gitignore
git add . && git commit -m "Ignora"
git status
git lg
git log --oneline
git checkout HEAD~2
git status
git switch -
git log --graph
git reset --soft HEAD~1
git status -s
git reset --hard HEAD
git status
git show --stat HEAD
git branch nova
git switch nova
echo z > z.txt
git switch main
git add z.txt
git commit -m z
git switch main
git merge nova --no-ff
@editor 
git merge --abort
git lga
gti status
git sttaus
cd ..
ls
git log
