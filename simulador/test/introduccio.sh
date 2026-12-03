## Exercici 01 Introducció
git config --global user.name "Alumne"
git config --global user.email "alumne@example.com"
mkdir bloc1_exercici
cd bloc1_exercici
git init -q
echo -e "El Hobbit\nDune\n1984" > llibres.txt
git add llibres.txt
git commit -m "Afegits tres llibres"
echo "Fundació" >> llibres.txt
git commit -am "Afegit Fundació"
echo -e "Bohemian Rhapsody\nImagine\nHey Jude" > musica.txt
echo -e "Matrix\nAlien\nBlade Runner" > pelicules.txt
git add musica.txt
git commit -m "Afegides cançons"
echo -e "Lost\nDark\nThe Wire" > series.txt
git add pelicules.txt series.txt
git commit -m "Afegides pel·lícules i sèries"
sed -i '/Dune/d' llibres.txt
git commit -am "Eliminat Dune"
echo "Interstellar" >> pelicules.txt
git diff
git restore pelicules.txt
echo "registre" > $(date +%Y%m%d).log
git status -s
echo "*.log" > .gitignore
git status -s
git add .gitignore
git commit -m "Ignora els fitxers .log"
mkdir tmp
cp *.txt tmp
echo "tmp/" >> .gitignore
git status -s
git commit -am "Ignora la carpeta tmp"
git log --oneline
