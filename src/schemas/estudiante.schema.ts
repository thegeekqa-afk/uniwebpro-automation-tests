import { z } from 'zod';
import { isoDate } from './carrera.schema';

export const EstudianteInputSchema = z.object({
  nombres: z.string(),
  apellidos: z.string(),
  tipo_documento: z.string(),
  numero_documento: z.string(),
  correo: z.string(),
  telefono: z.string().optional(),
  fecha_nacimiento: z.string().optional(),
  direccion: z.string().optional(),
  carrera_id: z.number().int(),
  estado: z.enum(['activo', 'inactivo']),
  foto_url: z.string().optional(),
});
export type EstudianteInput = z.infer<typeof EstudianteInputSchema>;

/** GET /api/estudiantes hace JOIN con carreras y agrega `carrera_nombre`. */
export const EstudianteSchema = EstudianteInputSchema.extend({
  id: z.number().int().positive(),
  telefono: z.string().nullable(),
  fecha_nacimiento: isoDate.nullable(),
  direccion: z.string().nullable(),
  foto_url: z.string().nullable(),
  estado: z.string(),
  carrera_nombre: z.string(),
  created_at: isoDate,
  updated_at: isoDate,
});
export type Estudiante = z.infer<typeof EstudianteSchema>;

export const EstudianteListSchema = z.array(EstudianteSchema);
export const EstudianteCreatedSchema = EstudianteInputSchema.extend({ id: z.number().int().positive() });
