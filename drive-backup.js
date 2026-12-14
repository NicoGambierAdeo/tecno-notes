"use strict";

(() => {
  const CLIENT_ID = "905224835740-cjk41fprp4h78abg115kvo1j3jghv0nh.apps.googleusercontent.com";
  const SCOPE = "https://www.googleapis.com/auth/drive.file";
  const connectButton = document.querySelector("#drive-connect");
  const status = document.querySelector("#drive-status");
  const editorStatus = document.querySelector("#drive-editor-status");
  const restoreControls = document.querySelector("#drive-restore-controls");
  const backups = document.querySelector("#drive-backups");
  const restoreButton = document.querySelector("#drive-restore");
  let token = null;
  let expiresAt = 0;
  let expiryTimer;
  let saveTimer;
  let pending = false;
  let saving = false;
  let knownFiles = new Set();
  let connection = 0;
  const requests = new Set();

  function showStatus(message, shortMessage) {
    status.textContent = message;
    editorStatus.textContent = shortMessage;
  }

  function disconnect(message = "Google Drive déconnecté : sauvegarde en ligne inactive.") {
    connection++;
    token = null;
    expiresAt = 0;
    clearTimeout(expiryTimer);
    clearTimeout(saveTimer);
    saveTimer = null;
    for (const controller of requests) controller.abort();
    connectButton.disabled = false;
    connectButton.textContent = "Connecter Google Drive";
    restoreControls.hidden = true;
    knownFiles = new Set();
    showStatus(message, "Drive non connecté");
  }

  async function driveRequest(url, options = {}) {
    if (!token || Date.now() >= expiresAt) {
      disconnect("Accès Google Drive expiré. Reconnectez-vous pour reprendre les sauvegardes.");
      throw new Error("Google Drive access expired");
    }
    const requestToken = token;
    const controller = new AbortController();
    requests.add(controller);
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(url, {
        ...options,
        headers: { ...options.headers, Authorization: `Bearer ${requestToken}` },
        signal: controller.signal
      });
      if (!response.ok) {
        if (response.status === 401 && token === requestToken) {
          disconnect("Accès Google Drive expiré ou révoqué. Reconnectez-vous pour reprendre les sauvegardes.");
        }
        throw new Error(`Google Drive HTTP ${response.status}`);
      }
      return response;
    } finally {
      clearTimeout(timeout);
      requests.delete(controller);
    }
  }

  async function refreshBackups() {
    const currentConnection = connection;
    const params = new URLSearchParams({
      q: "trashed = false and appProperties has { key='app' and value='tecno-notes' }",
      fields: "files(id,name,createdTime)",
      orderBy: "createdTime desc",
      pageSize: "100",
      spaces: "drive"
    });
    const response = await driveRequest(`https://www.googleapis.com/drive/v3/files?${params}`);
    const data = await response.json();
    if (currentConnection !== connection) return;
    if (!Array.isArray(data.files)) throw new Error("Invalid Google Drive file list");
    knownFiles = new Set(data.files.map((file) => file.id));
    backups.replaceChildren();
    for (const file of data.files) {
      const option = document.createElement("option");
      option.value = file.id;
      const date = new Date(file.createdTime);
      option.textContent = Number.isFinite(date.getTime())
        ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date)
        : file.name;
      backups.append(option);
    }
    if (!data.files.length) {
      const option = document.createElement("option");
      option.textContent = "Aucune sauvegarde disponible";
      option.value = "";
      backups.append(option);
    }
    restoreButton.disabled = data.files.length === 0;
    restoreControls.hidden = false;
  }

  function scheduleBackup(delay = 3000) {
    pending = true;
    if (!token) {
      showStatus("Google Drive non connecté : modifications non sauvegardées en ligne.", "Drive non connecté");
      return;
    }
    clearTimeout(saveTimer);
    showStatus("Modifications en attente de sauvegarde sur Google Drive.", "Drive : en attente");
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveBackup();
    }, delay);
  }

  async function saveBackup() {
    if (saving || !pending || !token) return;
    if (!window.tecnoNotesBackup.canRead()) {
      showStatus("Sauvegarde Drive suspendue : les données locales n’ont pas pu être lues en sécurité.", "Drive : erreur");
      return;
    }
    const currentConnection = connection;
    const backup = window.tecnoNotesBackup.create();
    const boundary = `tecno-notes-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const metadata = {
      name: `Tecno-notes ${new Date().toISOString()}.json`,
      mimeType: "application/json",
      appProperties: { app: "tecno-notes" }
    };
    const body = new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(backup),
      `\r\n--${boundary}--`
    ], { type: `multipart/related; boundary=${boundary}` });
    pending = false;
    saving = true;
    showStatus("Sauvegarde sur Google Drive en cours…", "Drive : sauvegarde…");
    try {
      await driveRequest("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", {
        method: "POST",
        headers: { "Content-Type": body.type },
        body
      });
      if (currentConnection !== connection) {
        pending = true;
        return;
      }
      if (!pending) showStatus("Sauvegarde enregistrée sur Google Drive.", "Drive : enregistré");
      try {
        await refreshBackups();
      } catch (error) {
        console.error("Impossible de charger la liste des sauvegardes Drive :", error);
        if (currentConnection === connection && !pending) {
          showStatus("Sauvegarde enregistrée, mais la liste Drive est indisponible. Reconnectez-vous pour la restaurer.", "Drive : enregistré");
        }
      }
    } catch (error) {
      pending = true;
      console.error("Impossible de sauvegarder dans Google Drive :", error);
      if (currentConnection === connection && token) {
        showStatus("Échec de la sauvegarde Drive. Nouvelle tentative dans 15 secondes ; gardez la page ouverte.", "Drive : erreur");
        saveTimer = setTimeout(() => {
          saveTimer = null;
          saveBackup();
        }, 15000);
      }
    } finally {
      saving = false;
      if (currentConnection !== connection && token && pending) scheduleBackup();
      else if (currentConnection === connection && token && pending && !saveTimer) scheduleBackup();
    }
  }

  connectButton.addEventListener("click", () => {
    if (token) {
      disconnect();
      return;
    }
    if (!window.google?.accounts?.oauth2) {
      showStatus("Le service Google ne s’est pas chargé. Vérifiez votre connexion puis réessayez.", "Drive : erreur");
      return;
    }
    connectButton.disabled = true;
    showStatus("Connexion à Google Drive en cours…", "Drive : connexion…");
    const attempt = ++connection;
    const timeout = setTimeout(() => {
      if (connection === attempt && !token) disconnect("Connexion Google interrompue. Réessayez.");
    }, 120000);
    try {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPE,
        callback: async (response) => {
          if (connection !== attempt) return;
          clearTimeout(timeout);
          if (response.error || !response.access_token || !google.accounts.oauth2.hasGrantedAllScopes(response, SCOPE)) {
            disconnect("Accès à Google Drive non accordé. Aucune sauvegarde en ligne n’a été créée.");
            return;
          }
          token = response.access_token;
          expiresAt = Date.now() + Number(response.expires_in) * 1000;
          if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
            disconnect("Accès Google Drive invalide. Reconnectez-vous.");
            return;
          }
          expiryTimer = setTimeout(() => disconnect("Accès Google Drive expiré. Reconnectez-vous pour reprendre les sauvegardes."), Math.max(0, expiresAt - Date.now()));
          connectButton.disabled = false;
          connectButton.textContent = "Déconnecter Google Drive";
          showStatus("Google Drive connecté.", "Drive connecté");
          try {
            await refreshBackups();
          } catch (error) {
            console.error("Impossible de charger les sauvegardes Drive :", error);
            if (connection === attempt && token) {
              showStatus("Connexion établie, mais accès aux sauvegardes impossible. Vérifiez vos autorisations Google.", "Drive : erreur");
            }
            return;
          }
          if (connection === attempt && token && (pending || window.tecnoNotesBackup.create().notes.length)) scheduleBackup();
        },
        error_callback: (error) => {
          if (connection !== attempt) return;
          clearTimeout(timeout);
          console.error("Connexion Google impossible :", error);
          disconnect("Connexion Google interrompue ou refusée. Réessayez.");
        }
      });
      client.requestAccessToken();
    } catch (error) {
      clearTimeout(timeout);
      console.error("Connexion Google impossible :", error);
      disconnect("Impossible de démarrer la connexion Google. Réessayez.");
    }
  });

  restoreButton.addEventListener("click", async () => {
    const id = backups.value;
    if (!token || !knownFiles.has(id)) return;
    restoreButton.disabled = true;
    try {
      const response = await driveRequest(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`);
      const backup = await response.json();
      window.tecnoNotesBackup.restore(backup, document.querySelector("#backup-status"));
    } catch (error) {
      console.error("Impossible de restaurer la sauvegarde Drive :", error);
      if (token) showStatus("Impossible de lire la sauvegarde Drive. Vos notes n’ont pas été modifiées.", "Drive : erreur");
    } finally {
      restoreButton.disabled = !token || !knownFiles.size;
    }
  });

  window.addEventListener("notes-changed", () => scheduleBackup());
  window.addEventListener("beforeunload", (event) => {
    if (token && (pending || saving)) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
})();
