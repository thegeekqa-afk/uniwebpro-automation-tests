import { z } from 'zod';
import { isoDate } from './carrera.schema';

export const MateriaInputSchema = z.object({
  nombre: z.string(),
  codigo: z.string(),
  creditos: z.number().int(),
  semestre: z.number().int(),
  descripcion: z.string().optional(),
  carrera_id: z.number().int(),
  estado: z.enum(['activa', 'inactiva']),
});
export type MateriaInput = z.infer<typeof MateriaInputSchema>;

/** GET /api/materias hace JOIN con carreras y agrega `carrera_nombre`. */
export const MateriaSchema = MateriaInputSchema.extend({
  id: z.number().int().positive(),
  descripcion: z.string().nullable(),
  estado: z.string(),
  carrera_nombre: z.string(),
  created_at: isoDate,
  updated_at: isoDate,
});
export type Materia = z.infer<typeof MateriaSchema>;

export const MateriaListSchema = z.array(MateriaSchema);
export const MateriaCreatedSchema = MateriaInputSchema.extend({ id: z.number().int().positive() });
