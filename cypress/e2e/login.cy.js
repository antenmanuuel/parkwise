describe('User Login', () => {
    beforeEach(() => {
        cy.fixture('users').as('users');
    });

    it('should login with valid student credentials', function () {
        cy.ensureStudent();
        cy.login(this.users.validUser.email, this.users.validUser.password);
        cy.location('pathname', { timeout: 10000 }).should('eq', '/dashboard');
    });

    it('should login with valid admin credentials', function () {
        cy.login(this.users.admin.email, this.users.admin.password);
        cy.location('pathname', { timeout: 10000 }).should('eq', '/admin-dashboard');
    });

    it('should show error for invalid credentials', function () {
        cy.login(this.users.invalidUser.email, this.users.invalidUser.password);
        cy.get('[role="alert"]').should('be.visible').and('contain', 'Invalid email or password');
        cy.location('pathname').should('eq', '/login');
    });

    it('should validate required fields', () => {
        cy.visit('/login');
        cy.get('form').contains('button', 'Sign in').click();
        cy.get('#login-email-error').should('be.visible');
        cy.get('#login-password-error').should('be.visible');
    });

    it('should reject a wrong password', function () {
        cy.login(this.users.admin.email, 'short');
        cy.get('[role="alert"]').should('be.visible').and('contain', 'Invalid email or password');
    });

    it('should validate email format', () => {
        cy.login('invalid-email', 'password123');
        cy.get('#login-email-error').should('be.visible').and('contain', 'valid email');
    });
});
