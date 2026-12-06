import { parsearQr } from './qr-mesa';

describe('parsearQr', () => {
  it('extrae la mesa de la URL de producción con /view', () => {
    expect(parsearQr('https://orex.cl/mesa-trabajo/123/view')).toEqual({ tipo: 'mesa', id: 123 });
  });

  it('extrae la estación', () => {
    expect(parsearQr('https://orex.cl/estacion/45/view')).toEqual({ tipo: 'estacion', id: 45 });
  });

  it('extrae el polín', () => {
    expect(parsearQr('https://orex.cl/polin/9/view')).toEqual({ tipo: 'polin', id: 9 });
  });

  it('acepta la URL sin el sufijo /view', () => {
    expect(parsearQr('https://orex.cl/estacion/45')).toEqual({ tipo: 'estacion', id: 45 });
  });

  it('tolera host y esquema de los ambientes de prueba', () => {
    expect(parsearQr('http://10.0.2.2:8090/polin/7/view')).toEqual({ tipo: 'polin', id: 7 });
  });

  it('ignora query, fragmento y barra final', () => {
    expect(parsearQr('https://orex.cl/mesa-trabajo/88/view/?x=1#top')).toEqual({ tipo: 'mesa', id: 88 });
  });

  it('recorta espacios alrededor del texto leído', () => {
    expect(parsearQr('  https://orex.cl/estacion/9/view  ')).toEqual({ tipo: 'estacion', id: 9 });
  });

  it('rechaza una ruta que no es de OREX', () => {
    expect(parsearQr('https://orex.cl/faena/5')).toBeNull();
  });

  it('rechaza un id no numérico', () => {
    expect(parsearQr('https://orex.cl/polin/abc/view')).toBeNull();
  });

  it('rechaza el id cero', () => {
    expect(parsearQr('https://orex.cl/estacion/0/view')).toBeNull();
  });

  it('rechaza texto que no es una URL', () => {
    expect(parsearQr('mesa 123')).toBeNull();
  });

  it('rechaza un id suelto sin URL (eso es ingreso manual)', () => {
    expect(parsearQr('123')).toBeNull();
  });

  it('rechaza texto vacío', () => {
    expect(parsearQr('   ')).toBeNull();
  });
});
