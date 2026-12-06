/**
 * @jest-environment node
 */
import { readFileSync } from 'fs';
import { join } from 'path';

/** Lee los tokens de color de variables.css, para medir el contraste de la paleta declarada. */
function leerTokens(): Record<string, string> {
  const css = readFileSync(join(__dirname, 'variables.css'), 'utf8');
  const tokens: Record<string, string> = {};
  for (const [, nombre, valor] of css.matchAll(/(--[a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) {
    tokens[nombre] = valor.toLowerCase();
  }
  return tokens;
}

function luminancia(hex: string): number {
  const canal = (desde: number): number => {
    const v = parseInt(hex.slice(desde, desde + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

function contraste(a: string, b: string): number {
  const [clara, oscura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (clara + 0.05) / (oscura + 0.05);
}

const TOKENS = leerTokens();
const BLANCO = '#ffffff';
const color = (nombre: string): string => (nombre === 'blanco' ? BLANCO : TOKENS[nombre]);

/** Fondos claros sobre los que puede ir texto. */
const FONDOS_CLAROS = ['--surface', '--bg', '--line-soft'];

describe('paleta normalizada (WCAG 2.2 AA)', () => {
  it('declara todos los tokens que usan las reglas', () => {
    for (const nombre of ['--orange', '--on-orange', '--orange-fg', '--muted', '--faint', '--focus', '--ok-fg', '--obs-fg', '--no-fg']) {
      expect(TOKENS[nombre]).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it.each(['--ink', '--muted', '--orange-fg', '--ok-fg', '--obs-fg', '--no-fg', '--blue'])(
    '%s sirve como texto sobre los fondos claros (4,5 a 1)',
    texto => {
      for (const fondo of FONDOS_CLAROS) {
        expect(contraste(color(texto), color(fondo))).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it.each([
    ['--ok-fg', '--ok-bg'],
    ['--obs-fg', '--obs-bg'],
    ['--no-fg', '--no-bg'],
    ['--muted', '--line-soft'],
  ])('%s se lee sobre su fondo suave %s (4,5 a 1)', (texto, fondo) => {
    expect(contraste(color(texto), color(fondo))).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['--on-orange', '--orange'],
    ['--on-orange', '--orange-d'],
    ['--ink', '--amber'],
    ['blanco', '--ok-fg'],
    ['blanco', '--obs-fg'],
    ['blanco', '--no-fg'],
    ['blanco', '--muted'],
    ['blanco', '--blue'],
    ['blanco', '--ink'],
  ])('%s se lee encima del relleno %s (4,5 a 1)', (texto, relleno) => {
    expect(contraste(color(texto), color(relleno))).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['--ion-color-primary-contrast', '--ion-color-primary'],
    ['--ion-color-success-contrast', '--ion-color-success'],
    ['--ion-color-warning-contrast', '--ion-color-warning'],
    ['--ion-color-danger-contrast', '--ion-color-danger'],
    ['--ion-color-tertiary-contrast', '--ion-color-tertiary'],
    ['--ion-color-medium-contrast', '--ion-color-medium'],
  ])('el color de Ionic %s se lee sobre %s (4,5 a 1)', (texto, relleno) => {
    expect(contraste(color(texto), color(relleno))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['--ion-color-success', '--ion-color-warning', '--ion-color-danger', '--ion-color-tertiary', '--ion-color-medium'])(
    'el color de Ionic %s sirve como texto o borde sobre los fondos claros (4,5 a 1)',
    texto => {
      for (const fondo of FONDOS_CLAROS) {
        expect(contraste(color(texto), color(fondo))).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it('--faint y --focus se distinguen como gráfico sobre los fondos claros (3 a 1)', () => {
    for (const fondo of FONDOS_CLAROS) {
      expect(contraste(color('--faint'), color(fondo))).toBeGreaterThanOrEqual(3);
      expect(contraste(color('--focus'), color(fondo))).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(['--green', '--amber', '--red'])('el relleno de estado %s se distingue sobre la superficie blanca (3 a 1)', relleno => {
    expect(contraste(color(relleno), color('--surface'))).toBeGreaterThanOrEqual(3);
  });

  it('el naranja de marca no se usa como texto: por eso existe --orange-fg', () => {
    expect(contraste(color('--orange'), BLANCO)).toBeLessThan(4.5);
    expect(contraste(BLANCO, color('--orange'))).toBeLessThan(4.5);
  });
});
