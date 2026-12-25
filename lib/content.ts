import fs from "node:fs";
import path from "node:path";
import { buildCatalog, parseExerciseFile, parseOrderFile, parseTrackFile, type Catalog } from "./catalog";
import type { Area, Exercise, Level, Track } from "@/types/exercise";

const CONTENT_DIR = path.join(process.cwd(), "content");

function listJson(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true, encoding: "utf8" })
    .map((f) => f.replaceAll("\\", "/"))
    .filter((f) => f.endsWith(".json"))
    .sort();
}

/** Već pročitani zadaci, po putanji. Ponovo se čita samo fajl koji je u međuvremenu izmenjen. */
const parsed = new Map<string, { mtimeMs: number; exercise: Exercise }>();

function readExercise(dir: string, file: string): Exercise {
  const full = path.join(dir, file);
  const { mtimeMs } = fs.statSync(full);
  const known = parsed.get(file);
  if (known?.mtimeMs === mtimeMs) return known.exercise;
  const exercise = parseExerciseFile(file, fs.readFileSync(full, "utf8"));
  parsed.set(file, { mtimeMs, exercise });
  return exercise;
}

function loadCatalog(): Catalog {
  const exercisesDir = path.join(CONTENT_DIR, "exercises");
  const tracksDir = path.join(CONTENT_DIR, "tracks");

  const exercises = listJson(exercisesDir).map((file) => ({
    file,
    exercise: readExercise(exercisesDir, file),
  }));
  const tracks = listJson(tracksDir).map((file) => ({
    file,
    track: parseTrackFile(file, fs.readFileSync(path.join(tracksDir, file), "utf8")),
  }));

  const orderDir = path.join(CONTENT_DIR, "order");
  const orders = listJson(orderDir).map((file) => ({
    file,
    ...parseOrderFile(file, fs.readFileSync(path.join(orderDir, file), "utf8")),
  }));

  return buildCatalog(exercises, tracks, orders);
}

let cached: Catalog | undefined;

/**
 * Sinhrono čitanje fajlova: uđe u build, a nevalidan sadržaj obara `npm run build`.
 * U razvoju se izmene proveravaju pri svakom pristupu, da izmena JSON-a zadatka ne traži restart servera.
 */
function catalog(): Catalog {
  if (process.env.NODE_ENV === "development" || !cached) cached = loadCatalog();
  return cached;
}

export function getExercises(filter?: { area?: Area; level?: Level }): Exercise[] {
  return catalog().exercises.filter(
    (e) => (!filter?.area || e.area === filter.area) && (!filter?.level || e.level === filter.level),
  );
}

export function getExercise(id: string): Exercise | undefined {
  return catalog().exercises.find((e) => e.id === id);
}

export function getTracks(): Track[] {
  return catalog().tracks;
}

export function getTrack(id: string): Track | undefined {
  return catalog().tracks.find((t) => t.id === id);
}
