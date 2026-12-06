import { abreviaturaPosicion, ordenPosicion, sqlOrdenPosicion } from './posicion-polin';

describe('posiciones de polín', () => {
  it('ordena de izquierda a derecha, con el único al final, como la web', () => {
    const posiciones = ['DERECHO', 'UNICO', 'CENTRAL', 'IZQUIERDO', 'CENTRAL_DERECHO', 'CENTRAL_IZQUIERDO'];

    expect([...posiciones].sort((a, b) => ordenPosicion(a) - ordenPosicion(b))).toEqual([
      'IZQUIERDO',
      'CENTRAL_IZQUIERDO',
      'CENTRAL',
      'CENTRAL_DERECHO',
      'DERECHO',
      'UNICO',
    ]);
  });

  it('deja al final lo que no tiene posición o trae una desconocida', () => {
    expect(ordenPosicion(null)).toBeGreaterThan(ordenPosicion('UNICO'));
    expect(ordenPosicion('OTRA')).toBe(ordenPosicion(null));
  });

  it('abrevia como los sufijos de los identificadores', () => {
    expect(['IZQUIERDO', 'CENTRAL_IZQUIERDO', 'CENTRAL', 'CENTRAL_DERECHO', 'DERECHO', 'UNICO'].map(abreviaturaPosicion)).toEqual([
      'PI',
      'PCI',
      'PC',
      'PCD',
      'PD',
      'PU',
    ]);
    expect(abreviaturaPosicion('OTRA')).toBe('OTRA');
  });

  it('arma el CASE de SQL con el mismo orden', () => {
    expect(sqlOrdenPosicion('p.posicion_polin')).toBe(
      "CASE p.posicion_polin WHEN 'IZQUIERDO' THEN 0 WHEN 'CENTRAL_IZQUIERDO' THEN 1 WHEN 'CENTRAL' THEN 2 " +
        "WHEN 'CENTRAL_DERECHO' THEN 3 WHEN 'DERECHO' THEN 4 WHEN 'UNICO' THEN 5 ELSE 6 END",
    );
  });
});
