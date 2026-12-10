import { Locator, Page } from '@playwright/test';
import { BaseComponent } from './BaseComponent';

export type NavItem = 'Tablero' | 'Carreras' | 'Materias' | 'Estudiantes' | 'Configuración';

/** Sidebar (<aside>): brand, main navigation and profile. Hidden below 768px (`hidden md:flex`). */
export class Sidebar extends BaseComponent {
  readonly brand: Locator;
  readonly nav: Locator;
  readonly profileName: Locator;

  constructor(page: Page) {
    super(page.getByRole('complementary'));
    this.brand = this.root.getByRole('heading', { level: 1 });
    this.nav = this.root.getByRole('navigation');
    this.profileName = this.root.getByText('Admin User');
  }

  link(item: NavItem): Locator {
    return this.root.getByRole('link', { name: item, exact: true });
  }

  async goTo(item: NavItem): Promise<void> {
    await this.link(item).click();
  }
}

/** Header (<header>): mobile menu, global search, notifications and settings (buttons without an accessible name). */
export class Header extends BaseComponent {
  readonly globalSearch: Locator;
  readonly iconButtons: Locator;
  /** Hamburger button: only visible below `md` (first button in the header). */
  readonly mobileMenuButton: Locator;

  constructor(page: Page) {
    super(page.getByRole('banner'));
    this.globalSearch = this.root.getByPlaceholder('Buscar en el sistema...');
    this.iconButtons = this.root.getByRole('button');
    this.mobileMenuButton = this.root.locator('button.md\\:hidden');
  }
}
