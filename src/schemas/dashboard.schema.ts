import { z } from 'zod';
import { isoDate } from './carrera.schema';

export const StatsSchema = z.object({
  totalEstudiantes: z.number().int().nonnegative(),
  totalCarreras: z.number().int().nonnegative(),
  totalMaterias: z.number().int().nonnegative(),
  isMock: z.boolean(),
  dbError: z.string().nullable(),
});
export type Stats = z.infer<typeof StatsSchema>;

export const TrendSchema = z.object({
  label: z.string().min(1),
  /** Porcentaje redondeado del total de estudiantes. */
  value: z.number().int().min(0).max(100),
  count: z.number().int().nonnegative(),
});
export const TrendListSchema = z.array(TrendSchema);
export type Trend = z.infer<typeof TrendSchema>;

export const ActivitySchema = z.object({
  id: z.string().regex(/^(est|car|mat)_\d+$/),
  type: z.enum(['estudiante', 'carrera', 'materia']),
  title: z.string().min(1),
  desc: z.string(),
  time: isoDate,
});
export const ActivityListSchema = z.array(ActivitySchema);
export type Activity = z.infer<typeof ActivitySchema>;

/** Respuesta de error del backend: { error: string } (mensaje crudo de MySQL). */
export const ApiErrorSchema = z.object({ error: z.string() });
export const DeletedSchema = z.object({ message: z.string() });
