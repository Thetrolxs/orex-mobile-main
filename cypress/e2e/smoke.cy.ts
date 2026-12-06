describe('OREX Mobile — humo', () => {
  it('muestra la pantalla de login', () => {
    cy.visit('/login');
    cy.contains('OREX');
    cy.contains('Ingresar');
  });
});
