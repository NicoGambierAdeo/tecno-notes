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

function showWarning(message) {
  warning.textContent = message;
  warning.hidden = false;
}

function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every((note) =>
      note && typeof note.id === "string" && typeof note.title === "string" &&
      typeof note.content === "string" && Number.isFinite(note.createdAt) &&
      Number.isFinite(note.updatedAt))) {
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
    id: typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${now}-${Math.random().toString(36).slice(2)}`,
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
  const words = content.value.trim().match(/\S+/g);
  const count = words ? words.length : 0;
  $("#word-count").textContent = `${count} mot${count > 1 ? "s" : ""}`;
}

function render() {
  renderList();
  const note = notes.find((item) => item.id === selectedId);
  $("#empty-state").hidden = Boolean(note);
  $("#editor").hidden = !note;
  app.classList.toggle("editing", Boolean(note));
  if (!note) return;
  title.value = note.title;
  content.value = note.content;
  $("#note-date").textContent = `Créée le ${formatDate(note.createdAt, { day: "numeric", month: "long", year: "numeric" })}`;
  updateWordCount();
}

function updateNote() {
  const note = notes.find((item) => item.id === selectedId);
  if (!note) return;
  note.title = title.value;
  note.content = content.value;
  note.updatedAt = Date.now();
  saveNotes();
  renderList();
  updateWordCount();
}

$("#new-note").addEventListener("click", createNote);
$("#empty-new-note").addEventListener("click", createNote);
search.addEventListener("input", renderList);
title.addEventListener("input", updateNote);
content.addEventListener("input", updateNote);
$("#delete-note").addEventListener("click", () => {
  const note = notes.find((item) => item.id === selectedId);
  if (!note || !window.confirm(`Supprimer « ${note.title.trim() || "Sans titre"} » ? Cette action est irréversible.`)) return;
  notes = notes.filter((item) => item.id !== selectedId);
  selectedId = null;
  saveNotes();
  render();
});
$("#back").addEventListener("click", () => {
  selectedId = null;
  render();
});

loadNotes();
render();
