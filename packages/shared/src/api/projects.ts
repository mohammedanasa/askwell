// Owner project routes: GET/POST /api/projects, PATCH/DELETE /api/projects/:id.
import { z } from "zod";
import { MAX_NAME_CHARS } from "../limits";
import { IsoDateSchema, PublicKeySchema, UuidSchema } from "./common";

export const ProjectNameSchema = z.string().trim().min(1, "Name is required").max(MAX_NAME_CHARS);

export const ProjectSchema = z.object({
  id: UuidSchema,
  name: z.string(),
  publicKey: PublicKeySchema,
  messagesUsed: z.number().int().nonnegative(),
  periodStart: IsoDateSchema,
  createdAt: IsoDateSchema,
});
export type Project = z.infer<typeof ProjectSchema>;

// GET /api/projects
export const ListProjectsResponseSchema = z.object({ projects: z.array(ProjectSchema) });
export type ListProjectsResponse = z.infer<typeof ListProjectsResponseSchema>;

// POST /api/projects
export const CreateProjectInputSchema = z.strictObject({ name: ProjectNameSchema });
export type CreateProjectInput = z.infer<typeof CreateProjectInputSchema>;
export const CreateProjectResponseSchema = z.object({ project: ProjectSchema });
export type CreateProjectResponse = z.infer<typeof CreateProjectResponseSchema>;

// PATCH /api/projects/:id
export const RenameProjectInputSchema = z.strictObject({ name: ProjectNameSchema });
export type RenameProjectInput = z.infer<typeof RenameProjectInputSchema>;
export const RenameProjectResponseSchema = z.object({ project: ProjectSchema });
export type RenameProjectResponse = z.infer<typeof RenameProjectResponseSchema>;

// DELETE /api/projects/:id
export const DeleteProjectResponseSchema = z.object({ id: UuidSchema });
export type DeleteProjectResponse = z.infer<typeof DeleteProjectResponseSchema>;
