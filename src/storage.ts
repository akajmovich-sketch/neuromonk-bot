import * as fs from "fs";
import * as path from "path";

export interface ActiveQuest {
  id: number;
  title: string;
  description: string;
  assignedAt: string;
}

export interface User {
  id: number;
  firstName: string;
  username: string | null;
  karmaPoints: number;
  level: string;
  hasOtchainySign: boolean;
  hasQuestSignupBonus: boolean;
  seenQuestIds: number[];
  completedQuestIds: number[];
  activeQuest: ActiveQuest | null;
  createdAt: string;
  updatedAt: string;
}

interface Database {
  users: Record<string, User>;
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

const DEFAULT_LEVEL = "Липтон в пакетике";

export function getLevelByKarma(points: number): string {
  if (points >= 12) return "Шэн 树";
  if (points >= 8) return "Да Хун Пао";
  if (points >= 5) return "Молочный улун";
  if (points >= 3) return "Ahmad брат";
  return DEFAULT_LEVEL;
}

function emptyDb(): Database {
  return { users: {} };
}

function readNumberArray(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
}

function migrateUser(raw: Record<string, unknown>): {
  user: User;
  changed: boolean;
} {
  const id = Number(raw.id);
  const firstName = typeof raw.firstName === "string" ? raw.firstName : "";
  const username =
    typeof raw.username === "string" && raw.username.length > 0
      ? raw.username
      : null;
  const karmaPoints =
    typeof raw.karmaPoints === "number" && Number.isFinite(raw.karmaPoints)
      ? raw.karmaPoints
      : 0;
  const hasOtchainySign = raw.hasOtchainySign === true;
  const now = new Date().toISOString();
  const createdAt =
    typeof raw.createdAt === "string" ? raw.createdAt : now;
  const updatedAt =
    typeof raw.updatedAt === "string" ? raw.updatedAt : now;

  // Старое поле "title" переименовано в "level".
  const legacyTitle = typeof raw.title === "string" ? raw.title : undefined;
  const storedLevel = typeof raw.level === "string" ? raw.level : undefined;
  const level =
    storedLevel ?? legacyTitle ?? getLevelByKarma(karmaPoints);

  let activeQuest: ActiveQuest | null = null;
  if (raw.activeQuest && typeof raw.activeQuest === "object") {
    const q = raw.activeQuest as Record<string, unknown>;
    if (
      typeof q.id === "number" &&
      typeof q.title === "string" &&
      typeof q.description === "string" &&
      typeof q.assignedAt === "string"
    ) {
      activeQuest = {
        id: q.id,
        title: q.title,
        description: q.description,
        assignedAt: q.assignedAt,
      };
    }
  }

  const rawSeen = readNumberArray(raw.seenQuestIds);
  const rawCompleted = readNumberArray(raw.completedQuestIds);
  const rawHasBonus =
    typeof raw.hasQuestSignupBonus === "boolean"
      ? raw.hasQuestSignupBonus
      : null;

  const seenQuestIds = rawSeen ?? [];
  // если активный квест есть, но в seenQuestIds его нет — добавим, чтобы не выдать его снова
  if (activeQuest && !seenQuestIds.includes(activeQuest.id)) {
    seenQuestIds.push(activeQuest.id);
  }
  const completedQuestIds = rawCompleted ?? [];

  // Эвристика для старых пользователей: если уже была карма / квест / активный квест,
  // считаем, что бонус за вход уже выдавался.
  let hasQuestSignupBonus = rawHasBonus ?? false;
  if (rawHasBonus === null) {
    if (
      karmaPoints > 0 ||
      activeQuest !== null ||
      seenQuestIds.length > 0 ||
      completedQuestIds.length > 0
    ) {
      hasQuestSignupBonus = true;
    }
  }

  const user: User = {
    id,
    firstName,
    username,
    karmaPoints,
    level,
    hasOtchainySign,
    hasQuestSignupBonus,
    seenQuestIds,
    completedQuestIds,
    activeQuest,
    createdAt,
    updatedAt,
  };

  const changed =
    storedLevel === undefined ||
    legacyTitle !== undefined ||
    raw.activeQuest === undefined ||
    raw.hasOtchainySign === undefined ||
    rawSeen === null ||
    rawCompleted === null ||
    rawHasBonus === null;
  return { user, changed };
}

function ensureDb(): Database {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const db = emptyDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf8");
    return db;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as { users?: Record<string, unknown> };
    const rawUsers = parsed.users ?? {};
    const users: Record<string, User> = {};
    let migrated = false;
    for (const [key, value] of Object.entries(rawUsers)) {
      if (value && typeof value === "object") {
        const { user, changed } = migrateUser(value as Record<string, unknown>);
        users[key] = user;
        if (changed) migrated = true;
      }
    }
    const db: Database = { users };
    if (migrated) {
      writeDb(db);
    }
    return db;
  } catch (err) {
    console.error(
      "storage: не удалось прочитать data/db.json, файл будет пересоздан.",
      err
    );
    const db = emptyDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf8");
    return db;
  }
}

function writeDb(db: Database): void {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

export function getUser(id: number): User | undefined {
  const db = ensureDb();
  return db.users[String(id)];
}

export interface UserIdentity {
  id: number;
  firstName: string;
  username: string | null;
}

export function getOrCreateUser(identity: UserIdentity): User {
  const db = ensureDb();
  const key = String(identity.id);
  const existing = db.users[key];
  const now = new Date().toISOString();

  if (existing) {
    let changed = false;
    if (existing.firstName !== identity.firstName) {
      existing.firstName = identity.firstName;
      changed = true;
    }
    if (existing.username !== identity.username) {
      existing.username = identity.username;
      changed = true;
    }
    if (changed) {
      existing.updatedAt = now;
      writeDb(db);
    }
    return existing;
  }

  const user: User = {
    id: identity.id,
    firstName: identity.firstName,
    username: identity.username,
    karmaPoints: 0,
    level: DEFAULT_LEVEL,
    hasOtchainySign: false,
    hasQuestSignupBonus: false,
    seenQuestIds: [],
    completedQuestIds: [],
    activeQuest: null,
    createdAt: now,
    updatedAt: now,
  };
  db.users[key] = user;
  writeDb(db);
  return user;
}

/**
 * Снимает активный квест с пользователя. Чай-карма не списывается.
 */
export function clearActiveQuest(userId: number): User | undefined {
  const db = ensureDb();
  const user = db.users[String(userId)];
  if (!user) return undefined;
  if (user.activeQuest === null) return user;
  user.activeQuest = null;
  user.updatedAt = new Date().toISOString();
  writeDb(db);
  return user;
}

export interface QuestPayload {
  id: number;
  title: string;
  description: string;
}

export type TakeQuestResult =
  | { ok: true; kind: "first" | "next"; user: User; quest: QuestPayload }
  | { ok: false; reason: "no_user" }
  | { ok: false; reason: "already_has_quest"; user: User }
  | { ok: false; reason: "all_quests_done"; user: User }
  | { ok: false; reason: "no_quests_available" };

/**
 * Атомарно: выбирает случайный невидевшийся квест и записывает его пользователю.
 * - Первый раз (hasQuestSignupBonus = false) начисляет +1 чай-карму и поднимает флаг.
 * - Последующие разы — только пишет активный квест, без начисления баллов.
 * - Не повторяет квесты. Если пользователь уже видел все — возвращает all_quests_done,
 *   данные не меняются и второй круг автоматически не начинается.
 */
export function takeQuest(
  userId: number,
  allQuests: QuestPayload[]
): TakeQuestResult {
  if (allQuests.length === 0) {
    return { ok: false, reason: "no_quests_available" };
  }
  const db = ensureDb();
  const key = String(userId);
  const user = db.users[key];
  if (!user) return { ok: false, reason: "no_user" };
  if (user.activeQuest) {
    return { ok: false, reason: "already_has_quest", user };
  }

  const seen = new Set(user.seenQuestIds);
  const pool = allQuests.filter((q) => !seen.has(q.id));
  if (pool.length === 0) {
    return { ok: false, reason: "all_quests_done", user };
  }

  const quest = pool[Math.floor(Math.random() * pool.length)];
  const now = new Date().toISOString();

  user.activeQuest = {
    id: quest.id,
    title: quest.title,
    description: quest.description,
    assignedAt: now,
  };
  if (!user.seenQuestIds.includes(quest.id)) {
    user.seenQuestIds.push(quest.id);
  }

  const isFirstQuest = !user.hasQuestSignupBonus;
  if (isFirstQuest) {
    user.karmaPoints += 1;
    user.level = getLevelByKarma(user.karmaPoints);
    user.hasQuestSignupBonus = true;
  }
  user.updatedAt = now;

  writeDb(db);
  return {
    ok: true,
    kind: isFirstQuest ? "first" : "next",
    user,
    quest: { id: quest.id, title: quest.title, description: quest.description },
  };
}
