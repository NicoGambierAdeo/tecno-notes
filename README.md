# Tecno-notes — application de notes

Une application web de prise de notes sans compte ni serveur : créez, recherchez, modifiez et supprimez vos notes. Les modifications sont enregistrées automatiquement dans le stockage local du navigateur.

## Utilisation

Ouvrez `index.html` dans un navigateur récent, ou lancez un serveur statique depuis ce dossier, par exemple :

```shell
python -m http.server 8000
```

Puis ouvrez `http://localhost:8000`.

Les notes restent propres au navigateur, à l'appareil et à l'adresse utilisés : elles ne sont ni synchronisées ni sauvegardées en ligne. Effacer les données du site ou du navigateur peut les supprimer. La navigation privée et certains paramètres peuvent empêcher leur conservation.

## Sauvegarde et restauration

Utilisez « Télécharger une sauvegarde » pour enregistrer toutes vos notes dans un fichier JSON sur votre ordinateur. Conservez ce fichier en lieu sûr : il contient vos notes en clair. Vous pouvez aussi le déposer manuellement dans Google Drive pour en garder une copie en ligne. Répétez cette opération après vos modifications : il n'y a pas de synchronisation automatique.

« Importer une sauvegarde » ajoute les notes du fichier sans supprimer les notes existantes. Si une note a été modifiée depuis la sauvegarde, les deux versions sont conservées.

Logo Tecnomat issu du site [tecnomat.fr](https://www.tecnomat.fr/).
