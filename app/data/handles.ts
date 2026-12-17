import { prisma } from "@/prisma";
import {
  getRandomHandleBase,
  HANDLE_MAX_LENGTH,
  isValidHandle,
  normalizeHandle,
} from "@/lib/handles";
import { pageHandleBase } from "@/lib/pages/pageTypes";

const RESERVED_HANDLES = new Set([
  "about",
  "admin",
  "api",
  "calendar",
  "code_of_conduct",
  "explore",
  "feed",
  "help",
  "home",
  "login",
  "logout",
  "me",
  "messages",
  "new",
  "notifications",
  "null",
  "p",
  "page",
  "pages",
  "post",
  "profile",
  "root",
  "scene",
  "search",
  "settings",
  "support",
  "undefined",
  "user",
]);

const isHandleReserved = (handle: string) => {
  return RESERVED_HANDLES.has(handle);
};

// User and page handles share one namespace, so each kind checks the other.
const isHandleTaken = async (handle: string, excludeUserId?: number) => {
  if (await prisma.pages.findUnique({ where: { handle }, select: { id: true } })) {
    return true;
  }

  const existingUser = await prisma.userdetails.findFirst({
    where: {
      handle,
    },
    select: {
      userid: true,
    },
  });

  if (!existingUser) {
    return false;
  }

  return existingUser.userid !== excludeUserId;
};

const buildSuffixedHandle = (base: string, suffix: number) => {
  const suffixText = `_${suffix}`;
  const slicedBase = base.slice(0, HANDLE_MAX_LENGTH - suffixText.length);

  return `${slicedBase}${suffixText}`;
};

export const generateUniqueHandle = async (
  excludeUserId?: number,
  avoid: string[] = [],
): Promise<string> => {
  const blockedHandles = new Set(avoid.map((handle) => normalizeHandle(handle)));

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const base = getRandomHandleBase();

    if (!base || blockedHandles.has(base) || isHandleReserved(base)) {
      continue;
    }

    if (!(await isHandleTaken(base, excludeUserId))) {
      return base;
    }

    for (let suffix = 2; suffix < 50; suffix += 1) {
      const candidate = buildSuffixedHandle(base, suffix);

      if (blockedHandles.has(candidate) || isHandleReserved(candidate)) {
        continue;
      }

      if (!(await isHandleTaken(candidate, excludeUserId))) {
        return candidate;
      }
    }
  }

  const fallback = `artist_${Math.floor(1000 + Math.random() * 9000)}`;

  if (!isHandleReserved(fallback) && !(await isHandleTaken(fallback, excludeUserId))) {
    return fallback;
  }

  return generateUniqueHandle(excludeUserId, [...blockedHandles, fallback]);
};

export const resolveHandle = async ({
  requestedHandle,
  excludeUserId,
}: {
  requestedHandle?: string;
  excludeUserId?: number;
}): Promise<string> => {
  if (!requestedHandle) {
    return generateUniqueHandle(excludeUserId);
  }

  const normalizedHandle = normalizeHandle(requestedHandle);

  if (!normalizedHandle || !isValidHandle(normalizedHandle) || isHandleReserved(normalizedHandle)) {
    throw new Error(
      "Handle must be 3-30 characters using lowercase letters, numbers, or underscores.",
    );
  }

  if (await isHandleTaken(normalizedHandle, excludeUserId)) {
    throw new Error("That handle is already taken.");
  }

  return normalizedHandle;
};

// A new page's handle, made from its name: the name itself when it is free, otherwise the
// first free name_2, name_3…, and a random number after that.
export const generatePageHandle = async (name: string): Promise<string> => {
  const base = pageHandleBase(name);
  const isFree = async (handle: string) => !isHandleReserved(handle) && !(await isHandleTaken(handle));

  if (await isFree(base)) {
    return base;
  }
  for (let suffix = 2; suffix < 100; suffix += 1) {
    const candidate = buildSuffixedHandle(base, suffix);
    if (await isFree(candidate)) {
      return candidate;
    }
  }
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = buildSuffixedHandle(base, Math.floor(100 + Math.random() * 900000));
    if (await isFree(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Could not find a free handle for the page name "${base}"`);
};
