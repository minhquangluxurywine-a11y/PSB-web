import type {
  RevisionDiffItem,
  RevisionSnapshot,
  RevisionSnapshotPayload,
} from "./revisions.types";

const MISSING = Symbol("missing");
const MAX_LABEL_LENGTH = 240;

type FlatSnapshot = Map<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function pushValue(
  output: FlatSnapshot,
  path: string,
  value: unknown,
) {
  output.set(path || "(root)", value);
}

function flattenSnapshot(
  value: unknown,
  output: FlatSnapshot,
  path = "",
) {
  if (isRecord(value)) {
    const keys = Object.keys(value).sort();

    if (keys.length === 0) {
      pushValue(output, path, value);
      return;
    }

    for (const key of keys) {
      const childPath = path ? `${path}.${key}` : key;
      flattenSnapshot(value[key], output, childPath);
    }

    return;
  }

  pushValue(output, path, value);
}

function stringifyValue(value: unknown) {
  if (value === MISSING) {
    return "";
  }

  const text = JSON.stringify(value);
  const label = text ?? String(value);

  return label.length > MAX_LABEL_LENGTH
    ? `${label.slice(0, MAX_LABEL_LENGTH - 1)}...`
    : label;
}

function valuesEqual(beforeValue: unknown, afterValue: unknown) {
  return JSON.stringify(beforeValue) === JSON.stringify(afterValue);
}

export function createRevisionDiff(
  previousSnapshot: RevisionSnapshot,
  newSnapshot: RevisionSnapshotPayload,
): RevisionDiffItem[] {
  const before = new Map<string, unknown>();
  const after = new Map<string, unknown>();

  flattenSnapshot(previousSnapshot, before);
  flattenSnapshot(newSnapshot, after);

  const paths = [...new Set([...before.keys(), ...after.keys()])].sort();

  return paths.map((path) => {
    const beforeValue = before.has(path) ? before.get(path) : MISSING;
    const afterValue = after.has(path) ? after.get(path) : MISSING;
    const status = !before.has(path)
      ? "added"
      : !after.has(path)
        ? "removed"
        : valuesEqual(beforeValue, afterValue)
          ? "unchanged"
          : "changed";

    return {
      path,
      beforeValue: beforeValue === MISSING ? undefined : beforeValue,
      afterValue: afterValue === MISSING ? undefined : afterValue,
      beforeLabel: stringifyValue(beforeValue),
      afterLabel: stringifyValue(afterValue),
      status,
    };
  });
}
