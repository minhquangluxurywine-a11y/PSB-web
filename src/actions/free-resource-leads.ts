import { defineAction } from "astro:actions";

import { freeResourceLeadSubmissionSchema } from "@server/leads/schemas";
import { createFreeResourceLead } from "@server/leads/service";

export const freeResourceLeads = {
  submitFreeResourceLead: defineAction({
    accept: "form",
    input: freeResourceLeadSubmissionSchema,
    handler: async (input) => createFreeResourceLead(input),
  }),
};
