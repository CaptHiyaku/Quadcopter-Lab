import type {
  AuthSession,
  LoginPayload,
  RegisterPayload,
  UserAccount,
  UserRole,
} from "../types";

const USERS_KEY = "aerolab_users_v1";
const SESSION_KEY = "aerolab_session_v1";
const DEMO_SEEDED_KEY = "aerolab_demo_user_seeded_v1";

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari
const VALID_ROLES: readonly UserRole[] = ["pilot", "engineer", "admin"];

export const DEMO_ACCOUNT_EMAIL = "demo@aerolab.local";
export const DEMO_ACCOUNT_PASSWORD = "aerolab123";

interface StoredUser extends UserAccount {
  passwordHash: string;
  passwordSalt: string;
}

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson<T>(key: string, fallback: T): T {
  const storage = getStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error("Gagal menyimpan data ke localStorage. Periksa ruang penyimpanan browser.");
  }
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateSalt(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return Math.random().toString(36).slice(2, 14);
}

/**
 * Hash deterministik ringan khusus penyimpanan lokal tahap prototipe.
 * Saat migrasi ke backend produksi, ganti dengan verifikasi server (bcrypt / Argon2).
 */
function hashPassword(password: string, salt: string): string {
  const input = `${salt}:${password}:aerolab_v1`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;

  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i * 31;
    h2 = Math.imul(h2, 0x85ebca6b);
  }

  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function toPublicUser(stored: StoredUser): UserAccount {
  return {
    id: stored.id,
    name: stored.name,
    email: stored.email,
    role: stored.role,
    createdAt: stored.createdAt,
  };
}

function readUsers(): StoredUser[] {
  const data = readJson<unknown>(USERS_KEY, []);
  return Array.isArray(data) ? (data as StoredUser[]) : [];
}

function writeUsers(users: StoredUser[]): void {
  writeJson(USERS_KEY, users);
}

function createSession(user: UserAccount): AuthSession {
  const session: AuthSession = {
    token: generateId("tok"),
    user,
    expiresAt: new Date(Date.now() + SESSION_DURATION_MS).toISOString(),
  };
  writeJson(SESSION_KEY, session);
  return session;
}

export function ensureDemoUser(): UserAccount {
  const storage = getStorage();
  const users = readUsers();
  const existing = users.find((u) => normalizeEmail(u.email) === DEMO_ACCOUNT_EMAIL);

  if (existing) {
    if (storage && storage.getItem(DEMO_SEEDED_KEY) !== "1") {
      storage.setItem(DEMO_SEEDED_KEY, "1");
    }
    return toPublicUser(existing);
  }

  const salt = generateSalt();
  const demoUser: StoredUser = {
    id: "usr_demo_aerolab",
    name: "Demo Engineer",
    email: DEMO_ACCOUNT_EMAIL,
    role: "engineer",
    createdAt: new Date().toISOString(),
    passwordSalt: salt,
    passwordHash: hashPassword(DEMO_ACCOUNT_PASSWORD, salt),
  };

  writeUsers([...users, demoUser]);
  if (storage) {
    storage.setItem(DEMO_SEEDED_KEY, "1");
  }

  return toPublicUser(demoUser);
}

export function registerUser(payload: RegisterPayload): AuthSession {
  ensureDemoUser();

  const name = payload.name.trim();
  const email = normalizeEmail(payload.email);
  const password = payload.password;

  if (name.length < 2) {
    throw new Error("Nama minimal terdiri dari 2 karakter.");
  }
  if (!isValidEmail(email)) {
    throw new Error("Format email tidak valid.");
  }
  if (password.length < 6) {
    throw new Error("Password minimal terdiri dari 6 karakter.");
  }

  const users = readUsers();
  if (users.some((u) => normalizeEmail(u.email) === email)) {
    throw new Error("Email sudah terdaftar. Silakan login atau gunakan email lain.");
  }

  const role: UserRole =
    payload.role && VALID_ROLES.includes(payload.role) ? payload.role : "pilot";
  const salt = generateSalt();

  const newUser: StoredUser = {
    id: generateId("usr"),
    name,
    email,
    role,
    createdAt: new Date().toISOString(),
    passwordSalt: salt,
    passwordHash: hashPassword(password, salt),
  };

  writeUsers([...users, newUser]);
  return createSession(toPublicUser(newUser));
}

export function loginUser(payload: LoginPayload): AuthSession {
  ensureDemoUser();

  const email = normalizeEmail(payload.email);
  const password = payload.password;

  if (!email || !password) {
    throw new Error("Email dan password wajib diisi.");
  }

  const users = readUsers();
  const matched = users.find((u) => normalizeEmail(u.email) === email);

  if (!matched) {
    throw new Error("Email atau password tidak sesuai.");
  }

  const computedHash = hashPassword(password, matched.passwordSalt);
  if (computedHash !== matched.passwordHash) {
    throw new Error("Email atau password tidak sesuai.");
  }

  return createSession(toPublicUser(matched));
}

export function logoutUser(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(SESSION_KEY);
  } catch {
    // Abaikan error saat storage tidak tersedia
  }
}

export function getCurrentSession(): AuthSession | null {
  const session = readJson<AuthSession | null>(SESSION_KEY, null);
  if (!session || !session.user || !session.expiresAt) {
    return null;
  }

  const expiresMs = Date.parse(session.expiresAt);
  if (Number.isNaN(expiresMs) || expiresMs <= Date.now()) {
    logoutUser();
    return null;
  }

  const users = readUsers();
  const freshUser = users.find((u) => u.id === session.user.id);
  if (!freshUser) {
    logoutUser();
    return null;
  }

  return {
    token: session.token,
    expiresAt: session.expiresAt,
    user: toPublicUser(freshUser),
  };
}

export function updateSessionProfile(updates: {
  name?: string;
  role?: UserRole;
}): AuthSession {
  const current = getCurrentSession();
  if (!current) {
    throw new Error("Sesi tidak ditemukan. Silakan login terlebih dahulu.");
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.id === current.user.id);
  if (idx === -1) {
    logoutUser();
    throw new Error("Akun pengguna tidak ditemukan.");
  }

  const nextName =
    updates.name !== undefined ? updates.name.trim() : users[idx].name;
  if (nextName.length < 2) {
    throw new Error("Nama minimal terdiri dari 2 karakter.");
  }

  const nextRole =
    updates.role && VALID_ROLES.includes(updates.role)
      ? updates.role
      : users[idx].role;

  const updatedStored: StoredUser = {
    ...users[idx],
    name: nextName,
    role: nextRole,
  };

  users[idx] = updatedStored;
  writeUsers(users);

  const updatedSession: AuthSession = {
    ...current,
    user: toPublicUser(updatedStored),
  };
  writeJson(SESSION_KEY, updatedSession);

  return updatedSession;
}