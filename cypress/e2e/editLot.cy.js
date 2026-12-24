describe('Edit Lot Information', () => {
    const lotName = 'Cypress Test Lot';
    const apiUrl = Cypress.env('apiUrl');
    let lotId;
    let headers;

    // Use a separate lot, so the real campus lots are never changed
    beforeEach(() => {
        cy.fixture('users').as('users');
        cy.fixture('lots').as('lots');
        cy.adminToken().then((token) => {
            headers = { Authorization: `Bearer ${token}` };
            cy.request({
                method: 'POST',
                url: `${apiUrl}/lots`,
                headers,
                body: {
                    lotId: `CY-${Date.now()}`,
                    name: lotName,
                    address: '1 Test Road',
                    location: { latitude: 40.9123, longitude: -73.1234 },
                    totalSpaces: 20,
                    availableSpaces: 20,
                    permitTypes: ['Visitor'],
                    rateType: 'Hourly',
                    hourlyRate: 2.5,
                    status: 'Active'
                }
            }).then(({ body }) => {
                lotId = (body.lot || body.data || body)._id;
            });
        });
    });

    afterEach(() => {
        cy.request({ method: 'DELETE', url: `${apiUrl}/lots/${lotId}`, headers });
    });

    const openLot = (users) => {
        cy.login(users.admin.email, users.admin.password);
        cy.location('pathname', { timeout: 10000 }).should('eq', '/admin-dashboard');
        cy.visit('/manage-lots');
        cy.get('input[placeholder*="Search"]').type(lotName);
        cy.get('tbody tr', { timeout: 10000 }).should('have.length', 1);
        return cy.contains('tbody tr', lotId);
    };

    it('edited lot successfully', function () {
        const { name, address, totalSpaces, availableSpaces } = this.lots.changedLot;

        openLot(this.users).find('button[title="Edit Lot"]').click();
        Object.entries({ name, address, totalSpaces, availableSpaces }).forEach(([field, value]) => {
            cy.get(`input[name="${field}"]`).type(`{selectall}${value}`);
        });
        cy.get('button[id="save changes"]').click();

        cy.request({ url: `${apiUrl}/lots/${lotId}`, headers }).its('body').should((body) => {
            expect(body.lot || body.data || body).to.include({ name, address, totalSpaces, availableSpaces });
        });
    });

    it('toggled lot successfully', function () {
        openLot(this.users).contains('Active');
        cy.contains('tbody tr', lotId).find('button[title="Set Inactive"]').click();
        cy.contains('tbody tr', lotId).contains('Inactive').should('be.visible');
    });
});
