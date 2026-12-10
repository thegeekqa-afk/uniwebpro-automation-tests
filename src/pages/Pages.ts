import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { CrudPage } from './CrudPage';
import { Toast } from '@components/FormModal';
import { APP } from '@config/env';

export type StatTitle = 'Total de Estudiantes' | 'Carreras Activas' | 'Materias Registradas';

/** Dashboard (Tablero): total cards, quick start guide, trends per program and recent activities. */
export class DashboardPage extends BasePage {
  readonly title = 'Resumen Corporativo';
  protected readonly path = APP.routes.dashboard;
  protected readonly loads = ['/api/stats', '/api/trends', '/api/activities'];

  readonly previewBanner: Locator;
  readonly quickStart: Locator;
  readonly trendsCard: Locator;
  readonly trendsEmpty: Locator;
  readonly activitiesCard: Locator;
  readonly activitiesEmpty: Locator;
  readonly activityTitles: Locator;

  constructor(page: Page) {
    super(page);
    this.previewBanner = this.main.getByText('Modo de Previsualización (Datos de Prueba)');
    this.quickStart = this.main.getByRole('heading', { name: 'Guía de Inicio Rápido' });
    this.trendsCard = this.card('Rendimiento Académico Mensual');
    this.trendsEmpty = this.main.getByText('Cargando tendencias... (o no hay datos)');
    this.activitiesCard = this.card('Actividades Recientes');
    this.activitiesEmpty = this.main.getByText('Sin actividades recientes');
    this.activityTitles = this.activitiesCard.locator('p').filter({ hasText: /^(Nueva inscripción|Carrera habilitada|Materia registrada)$/ });
  }

  /** Card container: the closest ancestor of the h3 that contains more than the title. */
  private card(heading: string): Locator {
    return this.main
      .getByRole('heading', { level: 3, name: heading })
      .locator('xpath=ancestor::div[contains(@class,"rounded")][1]');
  }

  /** Numeric value of a total card (the h3 next to its title). */
  async statValue(title: StatTitle): Promise<number> {
    const text = await this.main.getByText(title, { exact: true }).locator('xpath=following-sibling::h3[1]').innerText();
    return Number(text.replace(/\D/g, ''));
  }

  /** Pattern of a program's trend text: "<program> <n>% (<count> est.)". */
  static trendText(label: string, value: number, count: number): RegExp {
    const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`${esc}\\s*${value}%\\s*\\(${count} est\\.\\)`);
  }
}

export class CarrerasPage extends CrudPage {
  readonly title = 'Gestión de Carreras';
  protected readonly path = APP.routes.carreras;
  protected readonly loads = ['/api/carreras'];
  protected readonly addButtonName = 'Agregar Carrera';
  protected readonly apiPath = '/api/carreras';

  constructor(page: Page) {
    super(page, 'Buscar carreras...');
  }

  /** Form fields (exact labels as shown in the UI). */
  static readonly F = {
    nombre: 'Nombre de la Carrera',
    codigo: 'Código',
    duracion: 'Duración (Semestres)',
    facultad: 'Facultad',
    descripcion: 'Descripción',
    estado: 'Estado',
  } as const;
}

export class MateriasPage extends CrudPage {
  readonly title = 'Gestión de Materias';
  protected readonly path = APP.routes.materias;
  protected readonly loads = ['/api/materias', '/api/carreras'];
  protected readonly addButtonName = 'Nueva Materia';
  protected readonly apiPath = '/api/materias';

  static readonly F = {
    nombre: 'Nombre',
    codigo: 'Código',
    creditos: 'Créditos',
    semestre: 'Semestre',
    carrera: 'Carrera',
    descripcion: 'Descripción',
  } as const;
}

export class EstudiantesPage extends CrudPage {
  readonly title = 'Registro de Estudiantes';
  protected readonly path = APP.routes.estudiantes;
  protected readonly loads = ['/api/estudiantes', '/api/carreras'];
  protected readonly addButtonName = 'Registrar Estudiante';
  protected readonly apiPath = '/api/estudiantes';

  readonly toast: Toast;
  readonly emptyState: Locator;

  constructor(page: Page) {
    super(page, 'Buscar por nombre o documento...');
    this.toast = new Toast(page);
    this.emptyState = this.main.getByText('No se encontraron estudiantes para la búsqueda especificada.');
  }

  static readonly F = {
    nombres: 'Nombres',
    apellidos: 'Apellidos',
    tipoDoc: 'Tipo de Documento',
    numeroDoc: 'Número de Documento',
    correo: 'Correo Electrónico',
    telefono: 'Teléfono',
    nacimiento: 'Fecha de Nacimiento',
    carrera: 'Carrera',
    foto: 'URL de Fotografía del Estudiante (Opcional)',
    direccion: 'Dirección Residencial',
  } as const;
}

/** /config route: linked from the menu but with no view defined in the router. */
export class ConfigPage extends BasePage {
  readonly title = 'Configuración';
  protected readonly path = APP.routes.config;
  protected readonly loads: string[] = [];
  async waitForReady(): Promise<void> {
    await this.main.waitFor();
  }
}
