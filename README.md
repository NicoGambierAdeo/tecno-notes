# Tecno-notes — application de notes

Une application web de prise de notes sans compte ni serveur : créez, recherchez, modifiez et supprimez vos notes. Les modifications sont enregistrées automatiquement dans le stockage local du navigateur.

## Utilisation

Ouvrez `index.html` dans un navigateur récent, ou lancez un serveur statique depuis ce dossier, par exemple :

```shell
python -m http.server 8000
```

Puis ouvrez `http://localhost:8000`.

Sans connexion à Google Drive, les notes restent propres au navigateur, à l'appareil et à l'adresse utilisés. Effacer les données du site ou du navigateur peut les supprimer. La navigation privée et certains paramètres peuvent empêcher leur conservation.

## Sauvegarde et restauration

Cliquez sur « Connecter Google Drive » puis autorisez l'application Google « GSLIDE COPILOT » à accéder aux fichiers qu'elle crée. Une copie datée des notes est créée dans votre Drive après les modifications, tant que l'application est ouverte et connectée. Attendez la confirmation de sauvegarde avant de fermer la page. La connexion doit être renouvelée après rechargement ou expiration de l'accès. Les sauvegardes successives ne sont pas supprimées automatiquement et occupent de l'espace dans Drive.

Les sauvegardes Drive peuvent être sélectionnées et importées depuis l'application ; la restauration ajoute les notes sans effacer celles de l'appareil. Il s'agit de sauvegardes, pas d'une synchronisation automatique entre appareils. Les fichiers contiennent vos notes en clair et sont protégés par les accès à votre compte Google Drive.

Utilisez « Télécharger une sauvegarde » pour enregistrer toutes vos notes dans un fichier JSON sur votre ordinateur. Conservez ce fichier en lieu sûr : il contient vos notes en clair.

« Importer une sauvegarde » ajoute les notes du fichier sans supprimer les notes existantes. Si une note a été modifiée depuis la sauvegarde, les deux versions sont conservées.

Logo Tecnomat issu du site [tecnomat.fr](https://www.tecnomat.fr/).
