# Grid Party — Démarrage avec une Smart TV et des iPhones

Le jeu est gratuit à utiliser en local. **Un ordinateur reste nécessaire pour faire tourner le serveur**, même si le jeu s’affiche dans le navigateur de la télévision. Aucun abonnement et aucune application iPhone ne sont nécessaires.

## 1. Sur l’ordinateur

Installe Node.js 20 ou plus récent depuis https://nodejs.org/ si nécessaire. Décompresse le projet, ouvre un terminal dans ce dossier, puis lance :

```sh
npm ci
npm start
```

Ouvre **http://localhost:3000** sur cet ordinateur. Laisse le terminal ouvert et désactive la mise en veille de l’ordinateur pendant les parties. L’installation initiale demande Internet ; les parties suivantes fonctionnent sur le réseau local.

Tu peux aussi utiliser `START-MAC.command` ou `START-WINDOWS.bat` après installation de Node.js. Si le fichier Mac ne s’ouvre pas, les deux commandes ci-dessus suffisent.

## 2. Sur la télévision

Dans le panneau de l’ordinateur, clique sur **Setup**. Recopie l’adresse « TV » affichée dans le navigateur de ta Smart TV. Elle ressemble à `http://192.168.1.20:3000/display` : utilise bien **l’adresse réelle affichée par ton ordinateur**.

La télévision et l’ordinateur doivent utiliser le même réseau. Si le navigateur de la TV n’est pas compatible ou si le jeu manque de fluidité, branche l’ordinateur à la TV avec un câble **HDMI**. Ouvre alors la vue TV dans une deuxième fenêtre et place-la sur la télévision.

## 3. Sur chaque iPhone

1. Rejoins le même Wi-Fi que l’ordinateur.
2. Scanne le QR code de la télévision avec l’appareil photo.
3. Ouvre le lien dans Safari, choisis ton nom, puis touche **Ready**.
4. Quand tout le monde est prêt, lance la course depuis l’ordinateur avec **Start race**.

L’accélération est automatique. Maintiens **LEFT / RIGHT** pour tourner, **BRAKE** pour freiner et **BOOST** pour accélérer temporairement. **Recover car** replace la voiture sur le circuit. Les commandes fonctionnent en portrait et en paysage.

Regarde la télévision pendant la course et garde Safari au premier plan. Le pilotage par inclinaison n’est pas nécessaire : sur le réseau local HTTP, utilise les boutons tactiles.

## Pour essayer seul

Clique sur **Test drive**, puis sur **Start race**. Le clavier contrôle ta voiture : A / D pour tourner, S pour freiner, Espace pour le boost, R pour revenir sur la piste. Des robots remplissent le reste de la grille.

## À savoir

- Maximum : **8 voitures**, robots compris.
- 3 circuits et courses de 1, 3 ou 5 tours.
- Le classement du championnat cumule les points entre les manches.
- Un nouveau joueur rejoint entre les courses. Un joueur déconnecté peut retrouver sa voiture en rouvrant sa page Safari.
- Un Wi-Fi invité peut empêcher les appareils de communiquer. Utilise un réseau local normal et autorise Node.js dans le pare-feu de l’ordinateur.
- Fais un essai avec ta vraie télévision et deux iPhones avant l’événement. La compatibilité et la fluidité dépendent aussi de ces appareils et du Wi-Fi.
