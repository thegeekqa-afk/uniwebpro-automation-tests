import { z } from 'zod';

/** Fechas que MySQL serializa como ISO-8601. */
export const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'fecha ISO inválida');

export const EstadoCarrera = z.enum(['activa', 'inactiva']);

/** Payload que acepta POST/PUT /api/carreras (lo que envía el formulario). */
export const CarreraInputSchema = z.object({
  nombre: z.string(),
  codigo: z.string(),
  facultad: z.string(),
  descripcion: z.string().optional(),
  duracion_semestres: z.number().int(),
  estado: EstadoCarrera,
});
export type CarreraInput = z.infer<typeof CarreraInputSchema>;

/** Registro devuelto por GET /api/carreras (tabla `carreras`). */
export const CarreraSchema = CarreraInputSchema.extend({
  id: z.number().int().positive(),
  descripcion: z.string().nullable(),
  // Contrato de tipos: el enum lo valida la prueba de integridad (la BD contiene estados vacíos).
  estado: z.string(),
  created_at: isoDate,
  updated_at: isoDate,
});
export type Carrera = z.infer<typeof CarreraSchema>;

export const CarreraListSchema = z.array(CarreraSchema);

/** POST responde 201 con { id, ...body }. */
export const CarreraCreatedSchema = CarreraInputSchema.extend({ id: z.number().int().positive() });
/** PUT responde 200 con { id (string, tomado de la URL), ...body }. */
export const CarreraUpdatedSchema = CarreraInputSchema.extend({ id: z.union([z.string(), z.number()]) });
