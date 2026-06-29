import { z } from "zod";

import { REVISION_RESTORE_TARGETS } from "./revisions.types";

const restoreTargetSchema = z.enum(REVISION_RESTORE_TARGETS);

export const restoreRevisionInputSchema = z.object({
  id: z.string().trim().min(1, "Choose a revision to restore."),
  targetState: z
    .preprocess(
      (value) => (value == null || value === "" ? undefined : value),
      restoreTargetSchema.optional(),
    ),
  confirmation: z.string().trim().min(1, "Enter RESTORE or the entity label/id."),
});

export type RestoreRevisionInput = z.infer<typeof restoreRevisionInputSchema>;
