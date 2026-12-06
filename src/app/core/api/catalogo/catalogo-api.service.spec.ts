import { recolectarPaginado } from './catalogo-api.service';

describe('recolectarPaginado', () => {
  it('concatena todas las páginas hasta completar el total declarado', async () => {
    const paginas = [
      { items: [1, 2], total: 5 },
      { items: [3, 4], total: 5 },
      { items: [5], total: 5 },
    ];
    let llamada = 0;
    const progreso: number[] = [];

    const todo = await recolectarPaginado(
      async () => paginas[llamada++],
      cargados => progreso.push(cargados),
      2,
    );

    expect(todo).toEqual([1, 2, 3, 4, 5]);
    expect(progreso).toEqual([2, 4, 5]);
    expect(llamada).toBe(3);
  });

  it('pide las páginas en orden empezando desde 0', async () => {
    const pedidas: number[] = [];
    await recolectarPaginado(
      async (page: number) => {
        pedidas.push(page);
        return page === 0 ? { items: ['a', 'b'], total: 3 } : { items: ['c'], total: 3 };
      },
      undefined,
      2,
    );
    expect(pedidas).toEqual([0, 1]);
  });

  it('corta si una página vuelve vacía aunque el total no calce', async () => {
    const todo = await recolectarPaginado(async () => ({ items: [] as number[], total: 100 }));
    expect(todo).toEqual([]);
  });

  it('maneja un total de cero sin pedir de más', async () => {
    let llamadas = 0;
    const todo = await recolectarPaginado(async () => {
      llamadas++;
      return { items: [] as number[], total: 0 };
    });
    expect(todo).toEqual([]);
    expect(llamadas).toBe(1);
  });
});
