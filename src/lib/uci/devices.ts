// How many engine workers a review should use on this device (spec A06
// section 11): the smallest of a core cap, a memory cap and a device cap.

const IOS_AGENT = /iPhone|iPad|iPod/i;
const MOBILE_AGENT = /Android|Opera Mini/i;

interface DeviceNavigator {
  hardwareConcurrency?: number;
  deviceMemory?: unknown;
  userAgent?: string;
}

const readNavigator = (): DeviceNavigator | undefined =>
  typeof navigator === "undefined"
    ? undefined
    : (navigator as unknown as DeviceNavigator);

const coreCap = (cores: number | undefined): number => {
  if (typeof cores !== "number" || !Number.isFinite(cores)) return 1;
  return Math.max(1, cores - 4, Math.floor((2 * cores) / 3));
};

const memoryCap = (memory: unknown): number =>
  typeof memory === "number" && Number.isFinite(memory)
    ? Math.max(1, Math.round(memory))
    : 4;

const deviceCap = (agent: string): number => {
  if (IOS_AGENT.test(agent)) return 2;
  if (MOBILE_AGENT.test(agent)) return 4;
  return 8;
};

export const getRecommendedWorkersNb = (): number => {
  const nav = readNavigator();
  if (!nav) return 1;
  return Math.min(
    coreCap(nav.hardwareConcurrency),
    memoryCap(nav.deviceMemory),
    deviceCap(nav.userAgent ?? "")
  );
};
