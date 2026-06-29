import { randomUUID } from "node:crypto";

import { db } from "@db/client";
import { revisions } from "@db/schema/revisions";
import type { RecordRevisionInput } from "./revisions.types";

type RevisionInsertClient = Pick<typeof db, "insert">;

interface RecordRevisionOptions {
  dbClient?: RevisionInsertClient;
}

function isRevisionSnapshotPayload(value: unknown) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export async function recordRevision(
  input: RecordRevisionInput,
  { dbClient = db }: RecordRevisionOptions = {},
) {
  if (!isRevisionSnapshotPayload(input.newSnapshot)) {
    throw new Error("Revision newSnapshot must be a non-null object");
  }

  const values = {
    id: input.id ?? randomUUID(),
    entityType: input.entityType,
    entityId: input.entityId,
    entityLabel: input.entityLabel,
    changeType: input.changeType,
    previousSnapshot: input.previousSnapshot,
    newSnapshot: input.newSnapshot,
    createdByUserId: input.actorUserId,
    createdAt: input.createdAt ?? new Date(),
  };

  await dbClient.insert(revisions).values(values);

  return values;
}
