import { z } from 'zod';

/** Dates that MySQL serializes as ISO-8601. */
export const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'invalid ISO date');

export const EstadoCarrera = z.enum(['activa', 'inactiva']);

/** Payload accepted by POST/PUT /api/carreras (what the form sends). */
export const CarreraInputSchema = z.object({
  nombre: z.string(),
  codigo: z.string(),
  facultad: z.string(),
  descripcion: z.string().optional(),
  duracion_semestres: z.number().int(),
  estado: EstadoCarrera,
});
export type CarreraInput = z.infer<typeof CarreraInputSchema>;

/** Record returned by GET /api/carreras (`carreras` table). */
export const CarreraSchema = CarreraInputSchema.extend({
  id: z.number().int().positive(),
  descripcion: z.string().nullable(),
  // Type contract only: the enum is checked by the data integrity test (the DB contains empty statuses).
  estado: z.string(),
  created_at: isoDate,
  updated_at: isoDate,
});
export type Carrera = z.infer<typeof CarreraSchema>;

export const CarreraListSchema = z.array(CarreraSchema);

/** POST responds 201 with { id, ...body }. */
export const CarreraCreatedSchema = CarreraInputSchema.extend({ id: z.number().int().positive() });
/** PUT responds 200 with { id (string, taken from the URL), ...body }. */
export const CarreraUpdatedSchema = CarreraInputSchema.extend({ id: z.union([z.string(), z.number()]) });
