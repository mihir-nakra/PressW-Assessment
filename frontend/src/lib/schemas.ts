import { z } from "zod";

// SSE event schemas

export const TokenEventSchema = z.object({
  token: z.string(),
});

export const CookwareSubstitutionSchema = z.object({
  required: z.string(),
  substitute: z.string(),
  note: z.string(),
});

export const CookwareEventSchema = z.object({
  exact_match: z.array(z.string()),
  substitutable: z.array(CookwareSubstitutionSchema),
  missing: z.array(z.string()),
});

export const ToolCallEventSchema = z.object({
  tool: z.string(),
  query: z.string(),
  result_count: z.number(),
});

export const ReferenceItemSchema = z.object({
  url: z.string(),
  title: z.string(),
});

export const ReferencesEventSchema = z.object({
  references: z.array(ReferenceItemSchema),
});

export const DebugEventSchema = z.object({
  node: z.string(),
  step: z.string(),
  timestamp: z.number(),
  decision: z.string().nullish(),
  message: z.string().nullish(),
  output: z.record(z.string(), z.unknown()).nullish(),
});

export const ErrorEventSchema = z.object({
  error: z.string(),
});

export const DoneEventSchema = z.object({});

// REST response schemas

export const HealthResponseSchema = z.object({
  status: z.string(),
});

export const CookwareListResponseSchema = z.object({
  cookware: z.array(z.string()),
});

// Inferred types
export type TokenEvent = z.infer<typeof TokenEventSchema>;
export type CookwareSubstitution = z.infer<typeof CookwareSubstitutionSchema>;
export type CookwareEvent = z.infer<typeof CookwareEventSchema>;
export type ToolCallEvent = z.infer<typeof ToolCallEventSchema>;
export type ReferenceItem = z.infer<typeof ReferenceItemSchema>;
export type ReferencesEvent = z.infer<typeof ReferencesEventSchema>;
export type DebugEvent = z.infer<typeof DebugEventSchema>;
export type ErrorEvent = z.infer<typeof ErrorEventSchema>;
