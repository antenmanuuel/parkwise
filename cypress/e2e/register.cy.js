describe('User Registration', () => {
    beforeEach(() => {
        cy.fixture('users').as('users');
    });

    const fillForm = (user) => {
        cy.visit('/register');
        Object.entries(user).forEach(([field, value]) => cy.get(`#register-${field}`).type(value));
    };

    it('should register a new user and be approved by admin', function () {
        // Unique values, so the test can run more than once
        const timestamp = Date.now();
        const user = {
            firstName: 'Test',
            lastName: `User${timestamp}`,
            email: `testuser_${timestamp}@example.com`,
            sbuId: String(timestamp).slice(-9),
            password: 'password123',
            confirmPassword: 'password123'
        };

        fillForm(user);
        cy.get('form').contains('button', 'Create account').click();
        cy.contains('Account created').should('be.visible');
        cy.location('pathname', { timeout: 10000 }).should('eq', '/login');

        cy.login(this.users.admin.email, this.users.admin.password);
        cy.location('pathname', { timeout: 10000 }).should('eq', '/admin-dashboard');
        cy.contains('tr', user.email, { timeout: 10000 }).contains('button', 'Approve').click();
        cy.contains('tr', user.email).should('not.exist');

        cy.get('#profile-button').click();
        cy.get('#profile-dropdown').contains('Sign out').click();
        cy.get('#profile-button').should('not.exist');

        cy.login(user.email, user.password);
        cy.location('pathname', { timeout: 10000 }).should('eq', '/dashboard');
    });

    it('should validate required fields during registration', () => {
        cy.visit('/register');
        cy.get('form').contains('button', 'Create account').click();
        ['firstName', 'lastName', 'email', 'sbuId', 'password'].forEach((field) => {
            cy.get(`#register-${field}-error`).should('be.visible');
        });
    });

    it('should validate password confirmation match', () => {
        fillForm({
            firstName: 'Test',
            lastName: 'User',
            email: 'mismatch@example.com',
            sbuId: '123456789',
            password: 'password123',
            confirmPassword: 'password456'
        });
        cy.get('form').contains('button', 'Create account').click();
        cy.get('#register-confirmPassword-error').should('be.visible').and('contain', 'match');
    });
});
