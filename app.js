"use strict";

const STORAGE_KEY = "page-notes-v1";
const $ = (selector) => document.querySelector(selector);
const app = $(".app");
const list = $("#note-list");
const search = $("#search");
const title = $("#note-title");
const content = $("#note-content");
const warning = $("#storage-warning");
const saveStatus = $("#save-status");
let notes = [];
let selectedId = null;
let storageAvailable = true;
let savedSelection = null;

function validNotes(value) {
  if (!Array.isArray(value)) return false;
  const ids = new Set();
  return value.every((note) => {
    if (!note || typeof note.id !== "string" || !note.id || ids.has(note.id) ||
        typeof note.title !== "string" || typeof note.content !== "string" ||
        (note.html !== undefined && typeof note.html !== "string") ||
        !Number.isFinite(note.createdAt) || !Number.isFinite(note.updatedAt) ||
        !Number.isFinite(new Date(note.createdAt).getTime()) ||
        !Number.isFinite(new Date(note.updatedAt).getTime())) return false;
    ids.add(note.id);
    return true;
  });
}

function sanitizeHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const allowed = new Set(["DIV", "P", "BR", "B", "STRONG", "I", "EM", "SPAN", "FONT"]);
  const discarded = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH"]);
  function clean(node, parent) {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(document.createTextNode(node.data));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || discarded.has(node.tagName)) return;
    if (!allowed.has(node.tagName)) {
      for (const child of node.childNodes) clean(child, parent);
      return;
    }
    const element = document.createElement(node.tagName.toLowerCase());
    if (node.tagName === "FONT" && /^[1-6]$/.test(node.getAttribute("size"))) {
      element.setAttribute("size", node.getAttribute("size"));
    }
    if (node.style.backgroundColor === "rgb(255, 242, 168)") element.style.backgroundColor = "#fff2a8";
    if (node.style.fontWeight === "bold") element.style.fontWeight = "bold";
    if (node.style.fontStyle === "italic") element.style.fontStyle = "italic";
    for (const child of node.childNodes) clean(child, element);
    parent.append(element);
  }
  const result = document.createElement("div");
  for (const child of template.content.childNodes) clean(child, result);
  return result.innerHTML;
}

function newId() {
  return typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function showWarning(message) {
  warning.textContent = message;
  warning.hidden = false;
}

function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return;
    const parsed = JSON.parse(raw);
    if (!validNotes(parsed)) {
      throw new Error("Invalid notes data");
    }
    notes = parsed;
  } catch (error) {
    storageAvailable = false;
    showWarning("Impossible de lire les notes enregistrées. Les modifications de cette session ne seront pas sauvegardées, afin de préserver les données existantes.");
    console.error("Impossible de lire les notes :", error);
  }
}

function saveNotes() {
  if (!storageAvailable) {
    saveStatus.textContent = "Non enregistré";
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    saveStatus.textContent = "Enregistré";
    warning.hidden = true;
  } catch (error) {
    saveStatus.textContent = "Non enregistré";
    showWarning("Impossible d’enregistrer vos notes sur cet appareil. Vérifiez l’espace disponible et les paramètres de votre navigateur.");
    console.error("Impossible d’enregistrer les notes :", error);
  }
}

function formatDate(timestamp, options) {
  return new Intl.DateTimeFormat("fr-FR", options).format(new Date(timestamp));
}

function createNote() {
  const now = Date.now();
  const note = {
    id: newId(),
    title: "",
    content: "",
    createdAt: now,
    updatedAt: now
  };
  notes.unshift(note);
  selectedId = note.id;
  search.value = "";
  saveNotes();
  render();
  window.dispatchEvent(new Event("notes-changed"));
  title.focus();
}

function renderList() {
  const query = search.value.trim().toLocaleLowerCase("fr");
  const filtered = [...notes].sort((a, b) => b.updatedAt - a.updatedAt).filter((note) =>
    `${note.title}\n${note.content}`.toLocaleLowerCase("fr").includes(query));
  $("#note-count").textContent = notes.length;
  $("#list-count").textContent = filtered.length;
  list.replaceChildren();
  for (const note of filtered) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `note-card${note.id === selectedId ? " active" : ""}`;
    if (note.id === selectedId) button.setAttribute("aria-current", "true");
    const top = document.createElement("div");
    top.className = "card-top";
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.classList.add("card-icon");
    icon.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#icon-note");
    icon.append(use);
    const name = document.createElement("span");
    name.className = "card-title";
    name.textContent = note.title.trim() || "Sans titre";
    top.append(icon, name);
    const preview = document.createElement("div");
    preview.className = "card-preview";
    preview.textContent = note.content.trim().replace(/\s+/g, " ") || "Aucun contenu";
    const date = document.createElement("div");
    date.className = "card-date";
    date.textContent = formatDate(note.updatedAt, { day: "numeric", month: "short", year: "numeric" });
    button.append(top, preview, date);
    button.addEventListener("click", () => {
      selectedId = note.id;
      render();
    });
    list.append(button);
  }
  const empty = $("#list-empty");
  empty.hidden = filtered.length > 0;
  empty.textContent = query ? "Aucune note ne correspond à votre recherche." : "Vos notes apparaîtront ici.";
}

function updateWordCount() {
  const words = content.innerText.trim().match(/\S+/g);
  const count = words ? words.length : 0;
  $("#word-count").textContent = `${count} mot${count > 1 ? "s" : ""}`;
}

function render() {
  renderList();
  savedSelection = null;
  const note = notes.find((item) => item.id === selectedId);
  $("#empty-state").hidden = Boolean(note);
  $("#editor").hidden = !note;
  app.classList.toggle("editing", Boolean(note));
  if (!note) return;
  title.value = note.title;
  if (typeof note.html === "string") content.innerHTML = sanitizeHtml(note.html);
  else content.textContent = note.content;
  $("#note-date").textContent = `Créée le ${formatDate(note.createdAt, { day: "numeric", month: "long", year: "numeric" })}`;
  updateWordCount();
}

function updateNote() {
  const note = notes.find((item) => item.id === selectedId);
  if (!note) return;
  note.title = title.value;
  note.content = content.innerText;
  note.html = sanitizeHtml(content.innerHTML);
  note.updatedAt = Date.now();
  saveNotes();
  renderList();
  updateWordCount();
  window.dispatchEvent(new Event("notes-changed"));
}

function exportNotes() {
  const status = $("#backup-status");
  try {
    const backup = makeBackup();
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `tecno-notes-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = "Téléchargement lancé. Conservez le fichier en lieu sûr.";
  } catch (error) {
    status.textContent = "Impossible de créer le fichier de sauvegarde.";
    console.error("Impossible d’exporter les notes :", error);
  }
}

async function importNotes(file) {
  const status = $("#backup-status");
  let backup;
  try {
    backup = JSON.parse(await file.text());
  } catch (error) {
    status.textContent = "Impossible de lire ce fichier de sauvegarde.";
    console.error("Impossible de lire la sauvegarde :", error);
    return;
  }
  importBackup(backup, status);
}

function makeBackup() {
  return { format: "tecno-notes", version: 1, exportedAt: new Date().toISOString(), notes };
}

function importBackup(backup, status) {
  if (!backup || backup.format !== "tecno-notes" || backup.version !== 1 || !validNotes(backup.notes)) {
    status.textContent = "Fichier de sauvegarde invalide. Vos notes n’ont pas été modifiées.";
    return;
  }
  if (!storageAvailable) {
    status.textContent = "Import impossible : les données existantes ne peuvent pas être lues en sécurité.";
    return;
  }
  const merged = [...notes];
  const byId = new Map(merged.map((note) => [note.id, note]));
  let added = 0;
  for (const note of backup.notes) {
    const existing = byId.get(note.id);
    if (!existing) {
      merged.push(note);
      byId.set(note.id, note);
      added++;
    } else if (existing.title !== note.title || existing.content !== note.content ||
               (existing.html ?? null) !== (note.html ?? null) ||
               existing.createdAt !== note.createdAt || existing.updatedAt !== note.updatedAt) {
      let id;
      do { id = newId(); } while (byId.has(id));
      const copy = { ...note, id, title: `${note.title || "Sans titre"} (sauvegarde)` };
      merged.push(copy);
      byId.set(id, copy);
      added++;
    }
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch (error) {
    status.textContent = "Import impossible : les notes n’ont pas pu être enregistrées. Vos notes actuelles sont conservées.";
    console.error("Impossible d’enregistrer la sauvegarde importée :", error);
    return;
  }
  notes = merged;
  saveStatus.textContent = "Enregistré";
  warning.hidden = true;
  render();
  status.textContent = `${added} note${added > 1 ? "s" : ""} importée${added > 1 ? "s" : ""}. Les notes existantes ont été conservées.`;
  if (added) window.dispatchEvent(new Event("notes-changed"));
}

$("#new-note").addEventListener("click", createNote);
$("#empty-new-note").addEventListener("click", createNote);
search.addEventListener("input", renderList);
title.addEventListener("focus", () => { savedSelection = null; });
title.addEventListener("input", updateNote);
content.addEventListener("input", updateNote);
content.addEventListener("paste", (event) => {
  event.preventDefault();
  document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
});
document.addEventListener("selectionchange", () => {
  const selection = window.getSelection();
  if (selection.rangeCount && content.contains(selection.anchorNode) && content.contains(selection.focusNode)) {
    savedSelection = selection.getRangeAt(0).cloneRange();
  }
});
function formatText(command, value = null) {
  content.focus();
  if (savedSelection && content.contains(savedSelection.commonAncestorContainer)) {
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(savedSelection);
  }
  if (command === "hiliteColor" && document.queryCommandValue("backColor") === "rgb(255, 242, 168)") {
    value = "transparent";
  }
  const succeeded = document.execCommand(command, false, value);
  if (!succeeded) {
    $("#save-status").textContent = "Mise en forme indisponible";
    return;
  }
  const note = notes.find((item) => item.id === selectedId);
  if (note && note.html !== sanitizeHtml(content.innerHTML)) updateNote();
}
document.querySelectorAll("[data-format]").forEach((button) => {
  button.addEventListener("mousedown", (event) => event.preventDefault());
  button.addEventListener("click", () => {
    const format = button.dataset.format;
    formatText(format === "highlight" ? "hiliteColor" : format, format === "highlight" ? "#fff2a8" : null);
  });
});
$("#font-size").addEventListener("change", (event) => {
  if (event.target.value) formatText("fontSize", event.target.value);
  event.target.value = "";
});
$("#export-notes").addEventListener("click", exportNotes);
$("#import-notes").addEventListener("click", () => $("#backup-file").click());
$("#backup-file").addEventListener("change", async (event) => {
  const input = event.currentTarget;
  try {
    if (input.files[0]) await importNotes(input.files[0]);
  } finally {
    input.value = "";
  }
});
$("#delete-note").addEventListener("click", () => {
  const note = notes.find((item) => item.id === selectedId);
  if (!note || !window.confirm(`Supprimer « ${note.title.trim() || "Sans titre"} » ? Cette action est irréversible.`)) return;
  notes = notes.filter((item) => item.id !== selectedId);
  selectedId = null;
  saveNotes();
  render();
  window.dispatchEvent(new Event("notes-changed"));
});
$("#back").addEventListener("click", () => {
  selectedId = null;
  render();
});

loadNotes();
render();
window.tecnoNotesBackup = {
  create: makeBackup,
  restore: (backup, status) => importBackup(backup, status),
  canRead: () => storageAvailable
};
