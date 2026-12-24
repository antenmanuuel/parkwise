describe('Permit Management Tests', () => {
    const apiUrl = Cypress.env('apiUrl');
    let permitId;
    let permitNumber;
    let headers;

    beforeEach(() => {
        cy.fixture('users').as('users');
        permitNumber = `CY-${Date.now()}`;
        cy.ensureStudent().then((userId) => {
            cy.adminToken().then((token) => {
                headers = { Authorization: `Bearer ${token}` };
                cy.request({
                    method: 'POST',
                    url: `${apiUrl}/permits`,
                    headers,
                    body: {
                        permitNumber,
                        permitName: 'Cypress Permit',
                        permitType: 'Commuter Core',
                        userId,
                        userFullName: 'Test Test',
                        userEmail: 'test@example.com',
                        lots: [],
                        startDate: '2030-01-01',
                        endDate: '2030-05-31',
                        status: 'active',
                        price: 0,
                        paymentStatus: 'paid'
                    }
                }).then(({ body }) => {
                    permitId = body.permit._id;
                });
            });
        });
    });

    const openPermits = (users) => {
        cy.login(users.admin.email, users.admin.password);
        cy.location('pathname', { timeout: 10000 }).should('eq', '/admin-dashboard');
        cy.visit('/manage-permits');
        return cy.contains('tbody tr', permitNumber, { timeout: 10000 });
    };

    it('changed the end date successfully', function () {
        openPermits(this.users).find('button[title="Edit permit"]').click();
        cy.get('input[name="endDate"]').clear().type('2030-08-15');
        cy.contains('button', 'Update End Date').click();
        cy.contains('Permit end date updated successfully').should('be.visible');

        cy.request({ url: `${apiUrl}/permits/${permitId}`, headers }).its('body').should((body) => {
            expect((body.permit || body).endDate).to.contain('2030-08-15');
        });
        cy.request({ method: 'DELETE', url: `${apiUrl}/permits/${permitId}`, headers });
    });

    it('deleted a permit successfully', function () {
        openPermits(this.users).find('button[title="Delete permit"]').click();
        cy.contains('button', /^(Yes, )?Delete/).click();
        cy.contains('tbody tr', permitNumber).should('not.exist');
    });
});
