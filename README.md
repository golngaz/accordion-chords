# Accordion chords — accords main gauche

Outil web pour la main gauche de l'accordéon (système Stradella, claviers de 120, 96, 72 ou 48 basses) :

- **Accord → boutons** : combinaisons de boutons pour obtenir un accord (9, add9, maj7, m6, 13…), affichées sur le clavier et jouables.
- **Notes → accords** : à partir de quelques notes (deux suffisent), accords plausibles classés par probabilité, avec tonalité et basse en option.
- **Clavier libre → accords** : cliquer des boutons du clavier et voir les accords produits.

Page statique en HTML, CSS et JavaScript, sans dépendance ni build.

## Lancer

Avec Docker :

```sh
bin/console.sh up       # construit l'image et démarre → http://localhost:8080
bin/console.sh logs     # suit les logs
bin/console.sh status   # état du conteneur
bin/console.sh restart  # reconstruit et redémarre
bin/console.sh down     # arrête
```

Le port se règle avec la variable `PORT` :

```sh
PORT=3000 bin/console.sh up
# ou durablement :
cp .env.example .env   # puis modifier PORT
```

Sans Docker, ouvrir directement `index.html` dans un navigateur.

## Structure

```
index.html        page
css/style.css     styles
js/music.js       moteur musical (notes, accords, clavier, doigtés, probabilités)
js/app.js         interface
Dockerfile        image BusyBox httpd (~5 Mo) contenant le site
compose.yaml      service, port via $PORT
bin/console.sh    up, down, restart, logs, status
```

## Licence

MIT — voir [LICENSE](LICENSE).
